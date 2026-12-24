// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {ENDINGS} from "./SealedSettlement.sol";
import {Truce} from "./Truce.sol";

contract Rival is ZamaMultiChainConfig {
    struct Range {
        uint64 lowest;
        uint64 highest;
    }

    uint64 private constant USDC = 1e6;
    uint64 private constant DRAW_MAX = type(uint16).max;
    uint64 public constant POT = 4_200 * USDC;
    uint32 private constant WINDOW = 1 days;

    Truce public immutable truce;
    IERC7984 public immutable token;
    address public immutable arbiter;
    uint256 public duels;
    euint64 private immutable _pot;

    event Challenged(uint256 indexed dealId, address indexed invite);
    event Answered(uint256 indexed dealId, uint8 round);

    error NotYourDuel(address caller);

    constructor(Truce truce_, address arbiter_) {
        truce = truce_;
        token = truce_.token();
        arbiter = arbiter_;
        _pot = FHE.asEuint64(POT);
        FHE.allowThis(_pot);
    }

    function challenge(address invite, bytes calldata sealedBrief) external returns (uint256 dealId) {
        Truce.Terms memory terms = Truce.Terms({
            invite: invite,
            arbiter: arbiter,
            workWindow: WINDOW,
            reviewWindow: WINDOW,
            fixWindow: WINDOW,
            arbiterFee: 0
        });
        FHE.allowTransient(_pot, address(token));
        token.confidentialTransferAndCall(address(truce), _pot, abi.encode(terms, sealedBrief));
        dealId = truce.dealCount();
        emit Challenged(dealId, invite);
    }

    function answer(uint256 dealId) external {
        Truce.Deal memory deal = truce.getDeal(dealId);
        require(deal.client == address(this) && msg.sender == deal.freelancer, NotYourDuel(msg.sender));
        if (deal.status == Truce.Status.Working) {
            duels++;
            truce.openDispute(dealId);
        }
        truce.sealHeldLimits(dealId, _drawLimits());
        emit Answered(dealId, truce.getDeal(dealId).round);
    }

    function rangeOf(uint8 ending) public pure returns (Range memory) {
        if (ending == 1) return Range(1_600 * USDC, 3_400 * USDC);
        if (ending == 2) return Range(300 * USDC, 1_500 * USDC);
        return Range(2_200 * USDC, 4_000 * USDC);
    }

    function _drawLimits() private returns (euint64[ENDINGS] memory limits) {
        for (uint8 i = 0; i < ENDINGS; i++) {
            Range memory range = rangeOf(i + 1);
            euint64 draw = FHE.asEuint64(FHE.randEuint16());
            limits[i] = FHE.add(FHE.mulDiv(draw, range.highest - range.lowest, DRAW_MAX), range.lowest);
            FHE.allowTransient(limits[i], address(truce));
        }
    }
}
