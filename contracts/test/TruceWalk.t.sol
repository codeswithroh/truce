// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Truce} from "../src/Truce.sol";
import {TruceFixture} from "./TruceFixture.sol";

contract TruceWalkTest is TruceFixture {
    uint256 internal constant STEPS = 40;
    uint256 internal constant DEALS = 3;
    uint256 internal constant ACTIONS = 14;

    uint256 private _entropy;

    /// forge-config: default.fuzz.runs = 64
    function testFuzz_anyPathConservesMoneyAndEveryDealCanEnd(uint256 seed) public {
        _entropy = seed;
        disableHCULimits();
        for (uint256 i = 0; i < DEALS; i++) {
            _open(uint64(_random(FUNDS / DEALS)));
        }
        for (uint256 i = 0; i < STEPS; i++) {
            uint256 id = 1 + _random(DEALS);
            Truce.Status before = truce.getDeal(id).status;
            _act(id);
            if (_isClosed(before)) _assertStatus(id, before);
            _checkMoney();
        }
        for (uint256 id = 1; id <= DEALS; id++) {
            _forceEnd(id);
        }
        _checkMoney();
        assertEq(_balance(address(truce)), 0);
    }

    function _act(uint256 id) private {
        uint256 action = _random(ACTIONS);
        address actor = _someone();
        if (action == 0) return vm.warp(block.timestamp + _random(6 days));
        if (action <= 2) return _tryJoin(id);
        if (action <= 6) return _trySeal(id, actor);
        if (action <= 8) return _tryResolve(id);
        vm.prank(actor);
        (bool ok,) = address(truce).call(_plainCall(id, action));
        ok;
    }

    function _plainCall(uint256 id, uint256 action) private returns (bytes memory) {
        if (action == 9) return abi.encodeCall(truce.deliver, (id, bytes("sealed work")));
        if (action <= 11) return abi.encodeCall(truce.openDispute, (id));
        if (action == 12) return abi.encodeCall(truce.rule, (id, uint8(_random(110))));
        uint256 exit = _random(8);
        if (exit == 0) return abi.encodeCall(truce.release, (id));
        if (exit == 1) return abi.encodeCall(truce.forgo, (id));
        if (exit == 2) return abi.encodeCall(truce.cancelDeal, (id));
        if (exit == 3) return abi.encodeCall(truce.claimAfterReview, (id));
        if (exit == 4) return abi.encodeCall(truce.reclaimAfterMissedWork, (id));
        if (exit == 5) return abi.encodeCall(truce.splitAfterSilence, (id));
        return abi.encodeCall(truce.escalate, (id));
    }

    function _tryJoin(uint256 id) private {
        bytes memory signature = _signInvite(id, freelancer);
        vm.prank(freelancer);
        try truce.joinDeal(id, signature) {} catch {}
    }

    function _trySeal(uint256 id, address actor) private {
        uint64[3] memory limits;
        for (uint256 i = 0; i < 3; i++) {
            limits[i] = uint64(_random(FUNDS / 2));
        }
        try this.sealAs(id, actor, limits) {} catch {}
    }

    function sealAs(uint256 id, address actor, uint64[3] memory limits) external {
        _seal(id, actor, limits);
    }

    function _tryResolve(uint256 id) private {
        if (truce.getDeal(id).status == Truce.Status.Resolving) _resolve(id);
    }

    function _forceEnd(uint256 id) private {
        for (uint256 i = 0; i < 4; i++) {
            Truce.Status status = truce.getDeal(id).status;
            if (_isClosed(status)) return;
            if (status == Truce.Status.Open) {
                vm.prank(client);
                truce.cancelDeal(id);
                return;
            }
            uint256 deadline = truce.getDeal(id).stageDeadline;
            if (block.timestamp <= deadline) vm.warp(deadline + 1);
            vm.startPrank(stranger);
            if (status == Truce.Status.Working) truce.reclaimAfterMissedWork(id);
            else if (status == Truce.Status.Delivered) truce.claimAfterReview(id);
            else if (status == Truce.Status.Ruling) truce.splitAfterSilence(id);
            else truce.escalate(id);
            vm.stopPrank();
        }
        assertTrue(_isClosed(truce.getDeal(id).status));
    }

    function _checkMoney() private {
        uint256 held;
        for (uint256 id = 1; id <= DEALS; id++) {
            Truce.Deal memory deal = truce.getDeal(id);
            if (!_isClosed(deal.status)) held += plaintextOf(deal.pot);
        }
        assertEq(_balance(address(truce)), held);
        assertEq(held + _balance(client) + _balance(freelancer) + _balance(arbiter), FUNDS);
    }

    function _isClosed(Truce.Status status) private pure returns (bool) {
        return status >= Truce.Status.Paid;
    }

    function _someone() private returns (address) {
        address[4] memory people = [client, freelancer, arbiter, stranger];
        uint256 pick = _random(10);
        return pick < 4 ? people[0] : pick < 8 ? people[1] : pick == 8 ? people[2] : people[3];
    }

    function _random(uint256 below) private returns (uint256) {
        _entropy = uint256(keccak256(abi.encode(_entropy)));
        return _entropy % below;
    }
}
