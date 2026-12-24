// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TestFhevm, EncryptedInput} from "@fhevm/forge/TestFhevm.sol";
import {euint64, euint256, externalEuint64, externalEuint256} from "@fhevm/solidity/lib/FHE.sol";
import {Truce} from "../src/Truce.sol";
import {TestUSDC} from "../src/mocks/TestUSDC.sol";
import {TestConfidentialUSDC} from "../src/mocks/TestConfidentialUSDC.sol";

abstract contract TruceFixture is TestFhevm {
    uint64 internal constant USDC = 1e6;
    uint64 internal constant FUNDS = 50_000 * USDC;
    uint64 internal constant FEE = 25 * USDC;
    uint64 internal constant POT = 10_000 * USDC;

    TestUSDC internal usdc;
    TestConfidentialUSDC internal token;
    Truce internal truce;

    address internal client = makeAddr("client");
    address internal freelancer = makeAddr("freelancer");
    address internal arbiter = makeAddr("arbiter");
    address internal stranger = makeAddr("stranger");
    address internal invite;
    uint256 internal inviteKey;

    function setUp() public virtual override {
        super.setUp();
        (invite, inviteKey) = makeAddrAndKey("invite");
        usdc = new TestUSDC();
        token = new TestConfidentialUSDC(usdc);
        truce = new Truce(token);

        usdc.mint(client, FUNDS);
        vm.startPrank(client);
        usdc.approve(address(token), FUNDS);
        token.wrap(client, FUNDS);
        vm.stopPrank();
    }

    function _terms() internal view returns (Truce.Terms memory) {
        return Truce.Terms({
            invite: invite, arbiter: arbiter, workWindow: 14 days, reviewWindow: 5 days, fixWindow: 7 days, arbiterFee: FEE
        });
    }

    function _open(uint64 amount) internal returns (uint256) {
        return _openWith(amount, _terms());
    }

    function _openWith(uint64 amount, Truce.Terms memory terms) internal returns (uint256) {
        (externalEuint64 value, bytes memory proof) = encryptUint64(amount, address(token), client);
        vm.prank(client);
        token.confidentialTransferAndCall(address(truce), value, proof, abi.encode(terms, bytes("sealed")));
        return truce.dealCount();
    }

    function _start(uint64 amount) internal returns (uint256 id) {
        id = _open(amount);
        _join(id, freelancer, _signInvite(id, freelancer));
    }

    function _join(uint256 id, address account, bytes memory signature) internal {
        (externalEuint256 key, bytes memory proof) = encryptUint256(inviteKey, address(truce), account);
        vm.prank(account);
        truce.joinDeal(id, signature, key, proof);
    }

    function _deliver(uint256 id) internal {
        vm.prank(freelancer);
        truce.deliver(id, bytes("sealed work"));
    }

    function _dispute(uint64 amount) internal returns (uint256 id) {
        id = _start(amount);
        _deliver(id);
        vm.prank(client);
        truce.openDispute(id);
    }

    function _seal(uint256 id, address party, uint64[3] memory limits) internal {
        (externalEuint64[3] memory values, bytes memory proof) = _encryptLimits(party, limits);
        vm.prank(party);
        truce.sealLimits(id, values, proof);
    }

    function _encryptLimits(address party, uint64[3] memory limits)
        internal
        returns (externalEuint64[3] memory values, bytes memory proof)
    {
        EncryptedInput memory input = encryptValues(
            tvUint64(limits[0]), tvUint64(limits[1]), tvUint64(limits[2]), address(truce), party
        );
        for (uint256 i = 0; i < 3; i++) {
            values[i] = input.externalEuint64At(i);
        }
        proof = input.inputProof();
    }

    function _resolve(uint256 id) internal returns (uint8 ending) {
        bytes memory proof;
        (ending, proof) = decryptPublicWithSignatures(truce.getDeal(id).sealedEnding);
        truce.resolveRound(id, ending, proof);
    }

    function _playRound(uint256 id, uint64[3] memory ceilings, uint64[3] memory floors) internal returns (uint8) {
        _seal(id, client, ceilings);
        _seal(id, freelancer, floors);
        return _resolve(id);
    }

    function _failAllRounds(uint256 id) internal {
        for (uint256 i = 0; i < truce.MAX_ROUNDS(); i++) {
            assertEq(_playRound(id, _limits(1, 1, 1), _limits(2, 2, 2)), 0);
        }
    }

    function _limits(uint64 a, uint64 b, uint64 c) internal pure returns (uint64[3] memory) {
        return [a * USDC, b * USDC, c * USDC];
    }

    function _signInvite(uint256 id, address account) internal view returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(inviteKey, truce.joinDigest(id, account));
        return abi.encodePacked(r, s, v);
    }

    function _passDeadline(uint256 id) internal {
        vm.warp(uint256(truce.getDeal(id).stageDeadline) + 1);
    }

    function _balance(address account) internal returns (uint64) {
        euint64 handle = token.confidentialBalanceOf(account);
        return euint64.unwrap(handle) == 0 ? 0 : plaintextOf(handle);
    }

    function _award(uint256 id) internal returns (uint64) {
        return plaintextOf(truce.getDeal(id).award);
    }

    function _assertStatus(uint256 id, Truce.Status expected) internal view {
        assertEq(uint8(truce.getDeal(id).status), uint8(expected));
    }

    function _assertHidden(euint64 handle, string memory account) internal {
        vm.expectRevert();
        this.decryptAs(handle, account);
    }

    function joinAs(uint256 id, address account, bytes memory signature) external {
        _join(id, account, signature);
    }

    function readCaseKeyAs(uint256 id, string memory account) external returns (uint256) {
        return decrypt(truce.getCaseKey(id), address(truce), account);
    }

    function decryptAs(euint64 handle, string memory account) external returns (uint64) {
        return decrypt(handle, address(truce), account);
    }
}
