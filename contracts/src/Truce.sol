// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint8, euint64, euint256, externalEuint64, externalEuint256} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {IERC7984Receiver} from "@openzeppelin/confidential-contracts/interfaces/IERC7984Receiver.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ENDINGS, SealedSettlement} from "./SealedSettlement.sol";

contract Truce is ZamaMultiChainConfig, EIP712, IERC7984Receiver {
    enum Status {
        None,
        Open,
        Working,
        Delivered,
        Sealing,
        Resolving,
        Ruling,
        Paid,
        Refunded,
        Settled,
        Ruled,
        Cancelled
    }

    enum Ending {
        None,
        ClientKeepsWork,
        FreelancerKeepsWork,
        FixAndFinish
    }

    struct Terms {
        address invite;
        address arbiter;
        uint32 workWindow;
        uint32 reviewWindow;
        uint32 fixWindow;
        uint64 arbiterFee;
    }

    struct Deal {
        address client;
        address freelancer;
        Terms terms;
        uint40 stageDeadline;
        Status status;
        Ending ending;
        uint8 round;
        uint8 rulingPercent;
        bool clientSealed;
        bool freelancerSealed;
        euint64 pot;
        euint64 award;
        euint8 sealedEnding;
    }

    struct Moment {
        address actor;
        uint40 at;
        Status status;
        uint8 round;
    }

    struct Note {
        address author;
        uint40 at;
        bool isDelivery;
        bytes sealedText;
    }

    bytes32 private constant JOIN_TYPEHASH = keccak256("JoinDeal(uint256 dealId,address freelancer)");
    uint8 public constant MAX_ROUNDS = 3;
    uint32 public constant ROUND_WINDOW = 3 days;
    uint32 public constant RESOLVE_WINDOW = 1 days;
    uint32 public constant RULING_WINDOW = 14 days;
    uint32 public constant MIN_WINDOW = 1 hours;
    uint32 public constant MAX_WINDOW = 365 days;
    uint256 public constant MAX_BRIEF_BYTES = 4096;
    uint256 public constant MAX_NOTE_BYTES = 2048;

    IERC7984 public immutable token;
    uint256 public dealCount;
    mapping(uint256 dealId => Deal) private _deals;
    mapping(uint256 dealId => euint64[ENDINGS]) private _ceilings;
    mapping(uint256 dealId => euint64[ENDINGS]) private _floors;
    mapping(uint256 dealId => euint256) private _caseKeys;
    mapping(uint256 dealId => bytes) private _briefs;
    mapping(uint256 dealId => Moment[]) private _history;
    mapping(uint256 dealId => Note[]) private _notes;
    mapping(address account => uint256[]) private _dealsOf;

    event DealOpened(uint256 indexed dealId, address indexed client, address indexed arbiter);
    event DealJoined(uint256 indexed dealId, address indexed freelancer);
    event NoteAdded(uint256 indexed dealId, address indexed author, bool isDelivery);
    event DisputeOpened(uint256 indexed dealId, address indexed openedBy);
    event RoundStarted(uint256 indexed dealId, uint8 round);
    event LimitsSealed(uint256 indexed dealId, uint8 round, address indexed party);
    event RoundResolved(uint256 indexed dealId, uint8 round, Ending ending);
    event SentToArbiter(uint256 indexed dealId);
    event DealClosed(uint256 indexed dealId, Status status);
    event AmountDisclosed(uint256 indexed dealId, address indexed party, address indexed viewer);

    error WrongStatus(Status current);
    error NotAllowed(address caller);
    error DeadlinePassed();
    error DeadlinePending();
    error InvalidTerms();
    error InvalidInvite();
    error InvalidEnding();
    error InvalidPercent();
    error AlreadySealed();
    error InvalidNote();

    constructor(IERC7984 token_) EIP712("Truce", "1") {
        token = token_;
    }

    modifier inStatus(uint256 dealId, Status expected) {
        _requireStatus(dealId, expected);
        _;
    }

    modifier onlyAccount(address expected) {
        _requireAccount(expected);
        _;
    }

    modifier onlyParty(uint256 dealId) {
        _requireParty(dealId);
        _;
    }

    function onConfidentialTransferReceived(address, address from, euint64 amount, bytes calldata data)
        external
        onlyAccount(address(token))
        returns (ebool accepted)
    {
        (Terms memory terms, bytes memory sealedBrief) = abi.decode(data, (Terms, bytes));
        _requireTerms(terms, from, sealedBrief.length);

        uint256 dealId = ++dealCount;
        Deal storage deal = _deals[dealId];
        deal.client = from;
        deal.terms = terms;
        deal.pot = amount;
        FHE.allowThis(amount);
        FHE.allow(amount, from);
        _briefs[dealId] = sealedBrief;
        _dealsOf[from].push(dealId);
        _dealsOf[terms.arbiter].push(dealId);
        _record(dealId, Status.Open, from);
        emit DealOpened(dealId, from, terms.arbiter);

        accepted = FHE.asEbool(true);
        FHE.allowTransient(accepted, msg.sender);
    }

    function joinDeal(
        uint256 dealId,
        bytes calldata inviteSignature,
        externalEuint256 sealedKey,
        bytes calldata inputProof
    ) external inStatus(dealId, Status.Open) {
        Deal storage deal = _deals[dealId];
        require(msg.sender != deal.client && msg.sender != deal.terms.arbiter, NotAllowed(msg.sender));
        require(ECDSA.recover(joinDigest(dealId, msg.sender), inviteSignature) == deal.terms.invite, InvalidInvite());
        deal.freelancer = msg.sender;
        FHE.allow(deal.pot, msg.sender);
        _storeCaseKey(dealId, FHE.fromExternal(sealedKey, inputProof));
        _dealsOf[msg.sender].push(dealId);
        _enter(dealId, Status.Working, deal.terms.workWindow);
        emit DealJoined(dealId, msg.sender);
    }

    function cancelDeal(uint256 dealId) external inStatus(dealId, Status.Open) onlyAccount(_deals[dealId].client) {
        _refund(dealId, Status.Cancelled);
    }

    function deliver(uint256 dealId, bytes calldata sealedText)
        external
        inStatus(dealId, Status.Working)
        onlyAccount(_deals[dealId].freelancer)
    {
        Deal storage deal = _deals[dealId];
        _requireBefore(deal);
        _addNote(dealId, sealedText, true);
        _enter(dealId, Status.Delivered, deal.terms.reviewWindow);
    }

    function addNote(uint256 dealId, bytes calldata sealedText) external {
        Status status = _deals[dealId].status;
        bool active = status >= Status.Working && status <= Status.Ruling;
        require(active, WrongStatus(status));
        bool ruling = status == Status.Ruling && msg.sender == _deals[dealId].terms.arbiter;
        if (!ruling) _requireParty(dealId);
        _addNote(dealId, sealedText, false);
    }

    function release(uint256 dealId) external onlyAccount(_deals[dealId].client) {
        _requireLive(dealId);
        _payOut(dealId);
    }

    function forgo(uint256 dealId) external onlyAccount(_deals[dealId].freelancer) {
        _requireLive(dealId);
        _refund(dealId, Status.Refunded);
    }

    function claimAfterReview(uint256 dealId) external inStatus(dealId, Status.Delivered) {
        _requireAfter(_deals[dealId]);
        _payOut(dealId);
    }

    function reclaimAfterMissedWork(uint256 dealId) external inStatus(dealId, Status.Working) {
        _requireAfter(_deals[dealId]);
        _refund(dealId, Status.Refunded);
    }

    function openDispute(uint256 dealId) external onlyParty(dealId) {
        Deal storage deal = _deals[dealId];
        Status status = deal.status;
        require(status == Status.Working || status == Status.Delivered, WrongStatus(status));
        _requireBefore(deal);
        emit DisputeOpened(dealId, msg.sender);
        _nextRound(dealId);
    }

    function sealLimits(uint256 dealId, externalEuint64[ENDINGS] calldata limits, bytes calldata inputProof)
        external
        inStatus(dealId, Status.Sealing)
        onlyParty(dealId)
    {
        euint64[ENDINGS] memory opened;
        for (uint8 i = 0; i < ENDINGS; i++) {
            opened[i] = FHE.fromExternal(limits[i], inputProof);
        }
        _acceptLimits(dealId, opened);
    }

    function sealHeldLimits(uint256 dealId, euint64[ENDINGS] calldata limits)
        external
        inStatus(dealId, Status.Sealing)
        onlyParty(dealId)
    {
        for (uint8 i = 0; i < ENDINGS; i++) {
            require(FHE.isSenderAllowed(limits[i]), NotAllowed(msg.sender));
        }
        _acceptLimits(dealId, limits);
    }

    function resolveRound(uint256 dealId, uint8 ending, bytes calldata decryptionProof)
        external
        inStatus(dealId, Status.Resolving)
    {
        Deal storage deal = _deals[dealId];
        require(ending <= ENDINGS, InvalidEnding());
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = euint8.unwrap(deal.sealedEnding);
        FHE.checkSignatures(handles, abi.encode(ending), decryptionProof);

        emit RoundResolved(dealId, deal.round, Ending(ending));
        if (ending == 0) _nextRound(dealId);
        else _settle(dealId, Ending(ending));
    }

    function escalate(uint256 dealId) external {
        Deal storage deal = _deals[dealId];
        Status status = deal.status;
        require(status == Status.Sealing || status == Status.Resolving, WrongStatus(status));
        _requireAfter(deal);
        _sendToArbiter(dealId);
    }

    function rule(uint256 dealId, uint8 freelancerPercent)
        external
        inStatus(dealId, Status.Ruling)
        onlyAccount(_deals[dealId].terms.arbiter)
    {
        require(freelancerPercent <= 100, InvalidPercent());
        _requireBefore(_deals[dealId]);
        _applyRuling(dealId, freelancerPercent, _payArbiter(dealId));
    }

    function splitAfterSilence(uint256 dealId) external inStatus(dealId, Status.Ruling) {
        _requireAfter(_deals[dealId]);
        _applyRuling(dealId, 50, _deals[dealId].pot);
    }

    function discloseAmount(uint256 dealId, address viewer) external onlyParty(dealId) {
        require(viewer != address(0), NotAllowed(viewer));
        Deal storage deal = _deals[dealId];
        FHE.allow(deal.status == Status.Settled ? deal.award : deal.pot, viewer);
        emit AmountDisclosed(dealId, msg.sender, viewer);
    }

    function getDeal(uint256 dealId) external view returns (Deal memory) {
        return _deals[dealId];
    }

    function getHistory(uint256 dealId) external view returns (Moment[] memory) {
        return _history[dealId];
    }

    function getNotes(uint256 dealId) external view returns (Note[] memory) {
        return _notes[dealId];
    }

    function getCaseKey(uint256 dealId) external view returns (euint256) {
        return _caseKeys[dealId];
    }

    function getBrief(uint256 dealId) external view returns (bytes memory) {
        return _briefs[dealId];
    }

    function dealsOf(address account) external view returns (uint256[] memory) {
        return _dealsOf[account];
    }

    function getLimits(uint256 dealId)
        external
        view
        returns (euint64[ENDINGS] memory ceilings, euint64[ENDINGS] memory floors)
    {
        return (_ceilings[dealId], _floors[dealId]);
    }

    function joinDigest(uint256 dealId, address freelancer) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(JOIN_TYPEHASH, dealId, freelancer)));
    }

    function _storeCaseKey(uint256 dealId, euint256 caseKey) private {
        _caseKeys[dealId] = caseKey;
        FHE.allowThis(caseKey);
        FHE.allow(caseKey, _deals[dealId].client);
        FHE.allow(caseKey, msg.sender);
    }

    function _acceptLimits(uint256 dealId, euint64[ENDINGS] memory limits) private {
        Deal storage deal = _deals[dealId];
        _requireBefore(deal);
        _storeLimits(dealId, deal, limits);
        _record(dealId, Status.Sealing, msg.sender);
        emit LimitsSealed(dealId, deal.round, msg.sender);
        if (deal.clientSealed && deal.freelancerSealed) _compare(dealId, deal);
    }

    function _storeLimits(uint256 dealId, Deal storage deal, euint64[ENDINGS] memory limits) private {
        bool isClient = msg.sender == deal.client;
        require(!(isClient ? deal.clientSealed : deal.freelancerSealed), AlreadySealed());
        euint64[ENDINGS] storage target = isClient ? _ceilings[dealId] : _floors[dealId];
        for (uint8 i = 0; i < ENDINGS; i++) {
            euint64 limit = isClient ? FHE.min(limits[i], deal.pot) : limits[i];
            FHE.allowThis(limit);
            FHE.allow(limit, msg.sender);
            target[i] = limit;
        }
        if (isClient) deal.clientSealed = true;
        else deal.freelancerSealed = true;
    }

    function _compare(uint256 dealId, Deal storage deal) private {
        (deal.sealedEnding, deal.award) = SealedSettlement.resolve(_ceilings[dealId], _floors[dealId]);
        FHE.allowThis(deal.sealedEnding);
        FHE.makePubliclyDecryptable(deal.sealedEnding);
        _allowParties(deal, deal.award);
        _enter(dealId, Status.Resolving, RESOLVE_WINDOW);
    }

    function _nextRound(uint256 dealId) private {
        Deal storage deal = _deals[dealId];
        if (deal.round == MAX_ROUNDS) {
            _sendToArbiter(dealId);
            return;
        }
        deal.round++;
        deal.clientSealed = false;
        deal.freelancerSealed = false;
        _enter(dealId, Status.Sealing, ROUND_WINDOW);
        emit RoundStarted(dealId, deal.round);
    }

    function _settle(uint256 dealId, Ending ending) private {
        Deal storage deal = _deals[dealId];
        euint64 refund = FHE.sub(deal.pot, deal.award);
        deal.ending = ending;
        if (ending == Ending.FixAndFinish) {
            deal.pot = deal.award;
            _enter(dealId, Status.Working, deal.terms.fixWindow);
        } else {
            _close(dealId, Status.Settled);
            _pay(deal.freelancer, deal.award);
        }
        _pay(deal.client, refund);
    }

    function _sendToArbiter(uint256 dealId) private {
        FHE.allow(_caseKeys[dealId], _deals[dealId].terms.arbiter);
        _enter(dealId, Status.Ruling, RULING_WINDOW);
        emit SentToArbiter(dealId);
    }

    function _payArbiter(uint256 dealId) private returns (euint64 remaining) {
        Deal storage deal = _deals[dealId];
        if (deal.terms.arbiterFee == 0) return deal.pot;
        euint64 fee = FHE.min(deal.pot, deal.terms.arbiterFee);
        remaining = FHE.sub(deal.pot, fee);
        _pay(deal.terms.arbiter, fee);
    }

    function _applyRuling(uint256 dealId, uint8 freelancerPercent, euint64 amount) private {
        Deal storage deal = _deals[dealId];
        deal.rulingPercent = freelancerPercent;
        _close(dealId, Status.Ruled);
        euint64 freelancerCut = FHE.mulDiv(amount, uint64(freelancerPercent), uint64(100));
        _pay(deal.freelancer, freelancerCut);
        _pay(deal.client, FHE.sub(amount, freelancerCut));
    }

    function _payOut(uint256 dealId) private {
        _close(dealId, Status.Paid);
        _pay(_deals[dealId].freelancer, _deals[dealId].pot);
    }

    function _refund(uint256 dealId, Status status) private {
        _close(dealId, status);
        _pay(_deals[dealId].client, _deals[dealId].pot);
    }

    function _close(uint256 dealId, Status status) private {
        _record(dealId, status, msg.sender);
        _deals[dealId].stageDeadline = 0;
        emit DealClosed(dealId, status);
    }

    function _enter(uint256 dealId, Status status, uint32 window) private {
        _record(dealId, status, msg.sender);
        _deals[dealId].stageDeadline = uint40(block.timestamp + window);
    }

    function _addNote(uint256 dealId, bytes calldata sealedText, bool isDelivery) private {
        require(sealedText.length > 0 && sealedText.length <= MAX_NOTE_BYTES, InvalidNote());
        _notes[dealId].push(Note(msg.sender, uint40(block.timestamp), isDelivery, sealedText));
        emit NoteAdded(dealId, msg.sender, isDelivery);
    }

    function _record(uint256 dealId, Status status, address actor) private {
        Deal storage deal = _deals[dealId];
        deal.status = status;
        _history[dealId].push(Moment(actor, uint40(block.timestamp), status, deal.round));
    }

    function _pay(address to, euint64 amount) private {
        FHE.allowTransient(amount, address(token));
        token.confidentialTransfer(to, amount);
    }

    function _allowParties(Deal storage deal, euint64 amount) private {
        FHE.allowThis(amount);
        FHE.allow(amount, deal.client);
        FHE.allow(amount, deal.freelancer);
    }

    function _requireTerms(Terms memory terms, address client, uint256 briefBytes) private pure {
        bool valid = terms.invite != address(0) && terms.arbiter != address(0) && terms.arbiter != client
            && _validWindow(terms.workWindow) && _validWindow(terms.reviewWindow) && _validWindow(terms.fixWindow)
            && briefBytes <= MAX_BRIEF_BYTES;
        require(valid, InvalidTerms());
    }

    function _validWindow(uint32 window) private pure returns (bool) {
        return window >= MIN_WINDOW && window <= MAX_WINDOW;
    }

    function _requireStatus(uint256 dealId, Status expected) private view {
        Status current = _deals[dealId].status;
        require(current == expected, WrongStatus(current));
    }

    function _requireLive(uint256 dealId) private view {
        Status status = _deals[dealId].status;
        bool live = status == Status.Working || status == Status.Delivered || status == Status.Sealing
            || status == Status.Ruling;
        require(live, WrongStatus(status));
    }

    function _requireAccount(address expected) private view {
        require(msg.sender == expected, NotAllowed(msg.sender));
    }

    function _requireParty(uint256 dealId) private view {
        Deal storage deal = _deals[dealId];
        require(msg.sender == deal.client || msg.sender == deal.freelancer, NotAllowed(msg.sender));
    }

    function _requireBefore(Deal storage deal) private view {
        require(block.timestamp <= deal.stageDeadline, DeadlinePassed());
    }

    function _requireAfter(Deal storage deal) private view {
        require(block.timestamp > deal.stageDeadline, DeadlinePending());
    }
}
