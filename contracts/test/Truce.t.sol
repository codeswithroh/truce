// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {externalEuint64, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {Truce} from "../src/Truce.sol";
import {TruceFixture} from "./TruceFixture.sol";

contract TruceTest is TruceFixture {
    uint8 internal constant CLIENT_KEEPS = uint8(Truce.Ending.ClientKeepsWork);
    uint8 internal constant FREELANCER_KEEPS = uint8(Truce.Ending.FreelancerKeepsWork);
    uint8 internal constant FIX = uint8(Truce.Ending.FixAndFinish);

    function setUp() public override {
        super.setUp();
        disableHCULimits();
    }

    function test_picksTheEndingWithTheMostRoomToAgree() public {
        uint256 id = _dispute(POT);
        uint8 ending = _playRound(id, _limits(4_000, 1_000, 9_000), _limits(3_500, 2_000, 6_000));

        assertEq(ending, FIX);
        assertGe(_award(id), 6_000 * USDC);
        assertLe(_award(id), 9_000 * USDC);
    }

    function test_settlingPaysBothSidesAtOnce() public {
        uint256 id = _dispute(POT);
        assertEq(_playRound(id, _limits(6_000, 0, 0), _limits(4_000, 9_000, 9_000)), CLIENT_KEEPS);

        uint64 award = _award(id);
        assertEq(_balance(freelancer), award);
        assertEq(_balance(client), FUNDS - award);
        assertEq(_balance(address(truce)), 0);
        _assertStatus(id, Truce.Status.Settled);
    }

    function test_fixAndFinishRefundsTheDifferenceAndReopensTheWork() public {
        uint256 id = _dispute(POT);
        assertEq(_playRound(id, _limits(0, 0, 8_000), _limits(9_000, 9_000, 8_000)), FIX);
        assertEq(_balance(client), FUNDS - 8_000 * USDC);
        _assertStatus(id, Truce.Status.Working);

        _deliver(id);
        vm.prank(client);
        truce.release(id);
        assertEq(_balance(freelancer), 8_000 * USDC);
        assertEq(_balance(address(truce)), 0);
    }

    function test_failedRoundRevealsOnlyThatItFailed() public {
        uint256 id = _dispute(POT);
        assertEq(_playRound(id, _limits(3_000, 3_000, 3_000), _limits(3_001, 9_000, 4_000)), 0);

        assertEq(_award(id), 0);
        assertEq(truce.getDeal(id).round, 2);
        assertEq(_balance(address(truce)), POT);
        _assertStatus(id, Truce.Status.Sealing);
    }

    function test_threeFailedRoundsGoToTheArbiter() public {
        uint256 id = _dispute(POT);
        _failAllRounds(id);
        _assertStatus(id, Truce.Status.Ruling);

        vm.prank(arbiter);
        truce.rule(id, 35);
        uint64 share = (POT - FEE) * 35 / 100;
        assertEq(_balance(arbiter), FEE);
        assertEq(_balance(freelancer), share);
        assertEq(_balance(client), FUNDS - FEE - share);
    }

    function test_arbiterFeeNeverExceedsThePot() public {
        uint256 id = _dispute(10 * USDC);
        _failAllRounds(id);
        vm.prank(arbiter);
        truce.rule(id, 50);
        assertEq(_balance(arbiter), 10 * USDC);
        assertEq(_balance(client), FUNDS - 10 * USDC);
    }

    function test_silentArbiterEarnsNothing() public {
        uint256 id = _dispute(POT);
        _failAllRounds(id);
        _passDeadline(id);
        truce.splitAfterSilence(id);
        assertEq(_balance(arbiter), 0);
        assertEq(_balance(freelancer), POT / 2);
    }

    function test_onlyPeopleInTheDealCanAddNotes() public {
        uint256 id = _open(POT);
        vm.prank(client);
        vm.expectRevert(abi.encodeWithSelector(Truce.WrongStatus.selector, Truce.Status.Open));
        truce.addNote(id, bytes("early"));

        id = _dispute(POT);
        vm.prank(arbiter);
        vm.expectRevert(abi.encodeWithSelector(Truce.NotAllowed.selector, arbiter));
        truce.addNote(id, bytes("too soon"));
        _failAllRounds(id);

        address[3] memory people = [client, freelancer, arbiter];
        for (uint256 i = 0; i < people.length; i++) {
            vm.prank(people[i]);
            truce.addNote(id, bytes("sealed note"));
        }
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Truce.NotAllowed.selector, stranger));
        truce.addNote(id, bytes("spam"));

        Truce.Note[] memory notes = truce.getNotes(id);
        assertEq(notes.length, 4);
        assertTrue(notes[0].isDelivery);
        assertFalse(notes[3].isDelivery);
        assertEq(notes[3].author, arbiter);
    }

    function test_arbiterGetsTheCaseKeyOnlyWhenTheCaseArrives() public {
        uint256 id = _dispute(POT);
        assertEq(this.readCaseKeyAs(id, "client"), inviteKey);
        assertEq(this.readCaseKeyAs(id, "freelancer"), inviteKey);
        vm.expectRevert();
        this.readCaseKeyAs(id, "arbiter");

        _failAllRounds(id);
        assertEq(this.readCaseKeyAs(id, "arbiter"), inviteKey);
        vm.expectRevert();
        this.readCaseKeyAs(id, "stranger");
    }

    function test_emptyAndOversizedNotesAreRefused() public {
        uint256 id = _start(POT);
        uint256 limit = truce.MAX_NOTE_BYTES();
        vm.startPrank(freelancer);
        vm.expectRevert(Truce.InvalidNote.selector);
        truce.deliver(id, "");
        vm.expectRevert(Truce.InvalidNote.selector);
        truce.addNote(id, new bytes(limit + 1));
    }

    function test_roundsDoNotResetAfterAFix() public {
        uint256 id = _dispute(POT);
        for (uint256 i = 0; i < 2; i++) {
            _playRound(id, _limits(1, 1, 1), _limits(2, 2, 2));
        }
        _playRound(id, _limits(0, 0, 8_000), _limits(9_000, 9_000, 7_000));
        vm.prank(freelancer);
        truce.openDispute(id);
        _assertStatus(id, Truce.Status.Ruling);
    }

    function testFuzz_moneyIsConservedAndLimitsAreHonoured(uint64[3] memory ceilings, uint64[3] memory floors) public {
        for (uint256 i = 0; i < 3; i++) {
            ceilings[i] = uint64(bound(ceilings[i], 0, 2 * POT));
            floors[i] = uint64(bound(floors[i], 0, 2 * POT));
        }
        uint256 id = _dispute(POT);
        uint8 ending = _playRound(id, ceilings, floors);

        assertEq(ending, _expectedEnding(ceilings, floors));
        if (ending > 0) {
            assertGe(_award(id), floors[ending - 1]);
            assertLe(_award(id), ceilings[ending - 1]);
            assertLe(_award(id), POT);
        }
        assertEq(uint256(_balance(client)) + _balance(freelancer) + _balance(address(truce)), FUNDS);
    }

    function test_awardStaysInsideTheNarrowestGaps() public {
        for (uint64 gap = 0; gap < 12; gap++) {
            uint256 id = _dispute(POT / 100);
            _playRound(id, [1_000 + gap, uint64(0), uint64(0)], [uint64(1_000), POT, POT]);
            assertGe(_award(id), 1_000);
            assertLe(_award(id), 1_000 + gap);
        }
    }

    function test_extremeInputsCannotOverflow() public {
        uint256 id = _dispute(POT);
        uint64 top = type(uint64).max;
        assertEq(_playRound(id, [top, top, top], [top, top, uint64(0)]), FIX);
        assertLe(_award(id), POT);
    }

    function test_eachSideReadsOnlyItsOwnLimits() public {
        uint256 id = _dispute(POT);
        _seal(id, client, _limits(4_000, 1_000, 9_000));
        _seal(id, freelancer, _limits(3_500, 2_000, 6_000));
        (euint64[3] memory ceilings, euint64[3] memory floors) = truce.getLimits(id);

        for (uint256 i = 0; i < 3; i++) {
            _assertHidden(ceilings[i], "freelancer");
            _assertHidden(ceilings[i], "arbiter");
            _assertHidden(floors[i], "client");
            _assertHidden(floors[i], "arbiter");
        }
        assertEq(decrypt(ceilings[0], address(truce), "client"), 4_000 * USDC);
        assertEq(decrypt(floors[0], address(truce), "freelancer"), 3_500 * USDC);
    }

    function test_arbiterNeverSeesThePot() public {
        uint256 id = _dispute(POT);
        _failAllRounds(id);
        _assertHidden(truce.getDeal(id).pot, "arbiter");
    }

    function test_freelancerCanCheckTheFundingAfterJoining() public {
        uint256 id = _start(FUNDS + 1);
        assertEq(decrypt(truce.getDeal(id).pot, address(truce), "freelancer"), 0);
    }

    function test_disclosureOpensTheAmountToOneViewer() public {
        uint256 id = _dispute(POT);
        _playRound(id, _limits(6_000, 0, 0), _limits(4_000, 9_000, 9_000));
        vm.prank(freelancer);
        truce.discloseAmount(id, stranger);
        assertEq(decrypt(truce.getDeal(id).award, address(truce), "stranger"), _award(id));
        _assertHidden(truce.getDeal(id).pot, "stranger");

        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Truce.NotAllowed.selector, stranger));
        truce.discloseAmount(id, stranger);
    }

    function test_silentSideCannotStallTheDispute() public {
        uint256 id = _dispute(POT);
        _seal(id, client, _limits(1, 1, 1));
        vm.expectRevert(Truce.DeadlinePending.selector);
        truce.escalate(id);
        _passDeadline(id);
        truce.escalate(id);
        _assertStatus(id, Truce.Status.Ruling);

        _passDeadline(id);
        truce.splitAfterSilence(id);
        assertEq(_balance(freelancer), POT / 2);
    }

    function test_lostDecryptionCannotTrapTheMoney() public {
        uint256 id = _dispute(POT);
        _seal(id, client, _limits(5_000, 5_000, 5_000));
        _seal(id, freelancer, _limits(1, 1, 1));
        _passDeadline(id);
        truce.escalate(id);
        vm.prank(arbiter);
        truce.rule(id, 100);
        assertEq(_balance(freelancer), POT - FEE);
    }

    function test_limitsCannotBeChangedOnceSealed() public {
        uint256 id = _dispute(POT);
        _seal(id, client, _limits(1, 1, 1));
        (externalEuint64[3] memory values, bytes memory proof) = _encryptLimits(client, _limits(2, 2, 2));
        vm.prank(client);
        vm.expectRevert(Truce.AlreadySealed.selector);
        truce.sealLimits(id, values, proof);
    }

    function test_forgedEndingIsRejected() public {
        uint256 id = _dispute(POT);
        _seal(id, client, _limits(1, 1, 1));
        _seal(id, freelancer, _limits(2, 2, 2));
        (, bytes memory proof) = decryptPublicWithSignatures(truce.getDeal(id).sealedEnding);
        vm.expectRevert();
        truce.resolveRound(id, CLIENT_KEEPS, proof);
    }

    function test_happyPathPaysInFull() public {
        uint256 id = _start(POT);
        _deliver(id);
        vm.prank(client);
        truce.release(id);
        assertEq(_balance(freelancer), POT);
        _assertStatus(id, Truce.Status.Paid);
    }

    function test_silentClientCannotBlockPayment() public {
        uint256 id = _start(POT);
        _deliver(id);
        vm.expectRevert(Truce.DeadlinePending.selector);
        truce.claimAfterReview(id);
        _passDeadline(id);
        truce.claimAfterReview(id);
        assertEq(_balance(freelancer), POT);
    }

    function test_clientReclaimsWhenWorkNeverArrives() public {
        uint256 id = _start(POT);
        _passDeadline(id);
        truce.reclaimAfterMissedWork(id);
        assertEq(_balance(client), FUNDS);
    }

    function test_cancelBeforeAnyoneJoins() public {
        uint256 id = _open(POT);
        vm.prank(client);
        truce.cancelDeal(id);
        assertEq(_balance(client), FUNDS);
    }

    function test_freelancerCanForgo() public {
        uint256 id = _dispute(POT);
        vm.prank(freelancer);
        truce.forgo(id);
        assertEq(_balance(client), FUNDS);
    }

    function test_inviteIsBoundToOneWallet() public {
        uint256 id = _open(POT);
        bytes memory signature = _signInvite(id, freelancer);
        vm.expectRevert(Truce.InvalidInvite.selector);
        this.joinAs(id, stranger, signature);
    }

    function test_historyAndIndexesNeedNoIndexer() public {
        uint256 id = _dispute(POT);
        _seal(id, client, _limits(1, 1, 1));
        Truce.Moment[] memory history = truce.getHistory(id);

        assertEq(history.length, 5);
        assertEq(uint8(history[0].status), uint8(Truce.Status.Open));
        assertEq(history[4].actor, client);
        assertEq(history[4].round, 1);
        assertEq(truce.getBrief(id), bytes("sealed"));
        assertEq(truce.dealsOf(client).length, 1);
        assertEq(truce.dealsOf(freelancer)[0], id);
        assertEq(truce.dealsOf(arbiter)[0], id);
    }

    function test_onlyTheTokenCanOpenDeals() public {
        bytes memory data = abi.encode(_terms(), bytes("sealed"));
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Truce.NotAllowed.selector, stranger));
        truce.onConfidentialTransferReceived(stranger, stranger, euint64.wrap(0), data);
    }

    function _expectedEnding(uint64[3] memory ceilings, uint64[3] memory floors) private pure returns (uint8 best) {
        uint256 bestScore;
        for (uint8 i = 0; i < 3; i++) {
            uint256 ceiling = ceilings[i] < POT ? ceilings[i] : POT;
            uint256 score = floors[i] <= ceiling ? ceiling - floors[i] + 1 : 0;
            if (score > bestScore) (bestScore, best) = (score, i + 1);
        }
    }
}
