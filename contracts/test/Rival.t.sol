// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {euint64} from "@fhevm/solidity/lib/FHE.sol";
import {Rival} from "../src/Rival.sol";
import {Truce} from "../src/Truce.sol";
import {TruceFixture} from "./TruceFixture.sol";

contract RivalTest is TruceFixture {
    uint256 internal constant HCU_DEPTH_LIMIT = 5_000_000;

    Rival internal rival;

    function setUp() public override {
        super.setUp();
        rival = new Rival(truce, arbiter);
        usdc.mint(address(this), FUNDS);
        usdc.approve(address(token), FUNDS);
        token.wrap(address(rival), FUNDS);
    }

    function test_drawsLimitsInsideThePublishedRanges() public {
        uint256 id = _duel();
        (euint64[3] memory ceilings,) = truce.getLimits(id);
        for (uint8 i = 0; i < 3; i++) {
            Rival.Range memory range = rival.rangeOf(i + 1);
            uint64 limit = plaintextOf(ceilings[i]);
            assertGe(limit, range.lowest);
            assertLe(limit, range.highest);
        }
    }

    function test_nobodyCanOpenTheDrawnLimits() public {
        (euint64[3] memory ceilings,) = truce.getLimits(_duel());
        _assertHidden(ceilings[0], "freelancer");
        _assertHidden(ceilings[0], "arbiter");
        _assertHidden(ceilings[0], "stranger");
    }

    function test_playerSettlesWithTheRival() public {
        disableHCULimits();
        uint256 id = _duel();
        _seal(id, freelancer, _limits(100, 4_100, 4_100));
        assertEq(_resolve(id), uint8(Truce.Ending.ClientKeepsWork));
        assertEq(_balance(freelancer), _award(id));
        assertGe(_award(id), 100 * USDC);
    }

    function test_answersEveryRoundAndCountsOneDuel() public {
        disableHCULimits();
        uint256 id = _duel();
        for (uint8 round = 1; round <= 3; round++) {
            if (round > 1) _answer(id);
            _seal(id, freelancer, _limits(4_200, 4_200, 4_200));
            assertEq(_resolve(id), 0);
        }
        _assertStatus(id, Truce.Status.Ruling);
        assertEq(rival.duels(), 1);
    }

    function test_onlyThePlayerCanAskForAnAnswer() public {
        uint256 id = _challenge();
        vm.expectRevert(abi.encodeWithSelector(Rival.NotYourDuel.selector, stranger));
        vm.prank(stranger);
        rival.answer(id);
    }

    function test_partyCannotSealAValueItDoesNotHold() public {
        uint256 id = _duel();
        (euint64[3] memory ceilings,) = truce.getLimits(id);
        vm.expectRevert(abi.encodeWithSelector(Truce.NotAllowed.selector, freelancer));
        vm.prank(freelancer);
        truce.sealHeldLimits(id, ceilings);
    }

    function _challenge() private returns (uint256 id) {
        vm.prank(freelancer);
        id = rival.challenge(invite, bytes("sealed"));
        _join(id, freelancer, _signInvite(id, freelancer));
    }

    function _duel() private returns (uint256 id) {
        id = _challenge();
        _answer(id);
    }

    function _answer(uint256 id) private {
        resetHCU();
        vm.prank(freelancer);
        rival.answer(id);
        assertLt(lastHCU().maxHandle, HCU_DEPTH_LIMIT);
        resetHCU();
    }
}
