// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {FhevmHCUMeter} from "@fhevm/forge/IFhevm.sol";
import {TruceFixture} from "./TruceFixture.sol";

contract TruceCostTest is TruceFixture {
    uint256 internal constant HCU_TX_LIMIT = 20_000_000;
    uint256 internal constant HCU_DEPTH_LIMIT = 5_000_000;

    function test_everyStepFitsTheNetworkLimits() public {
        resetHCU();
        uint256 id = _start(POT);
        _checkCost("open and join");

        _deliver(id);
        vm.prank(client);
        truce.openDispute(id);
        _measureSeal(id, client, "client seals", _limits(4_000, 1_000, 9_000));
        _measureSeal(id, freelancer, "freelancer seals and compares", _limits(3_500, 2_000, 12_000));

        (uint8 ending, bytes memory proof) = decryptPublicWithSignatures(truce.getDeal(id).sealedEnding);
        resetHCU();
        truce.resolveRound(id, ending, proof);
        _checkCost("settle and pay");
    }

    function test_rulingFitsTheNetworkLimits() public {
        uint256 id = _dispute(POT);
        _passDeadline(id);
        truce.escalate(id);
        resetHCU();
        vm.prank(arbiter);
        truce.rule(id, 35);
        _checkCost("rule and pay");
    }

    function _measureSeal(uint256 id, address party, string memory label, uint64[3] memory limits) private {
        (externalEuint64[3] memory values, bytes memory proof) = _encryptLimits(party, limits);
        resetHCU();
        vm.prank(party);
        truce.sealLimits(id, values, proof);
        _checkCost(label);
    }

    function _checkCost(string memory label) private {
        FhevmHCUMeter memory cost = lastHCU();
        emit log_named_uint(string.concat(label, " total HCU"), cost.transaction);
        emit log_named_uint(string.concat(label, " depth HCU"), cost.maxHandle);
        assertLt(cost.transaction, HCU_TX_LIMIT);
        assertLt(cost.maxHandle, HCU_DEPTH_LIMIT);
    }
}
