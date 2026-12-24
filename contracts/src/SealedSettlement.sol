// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint8, euint64} from "@fhevm/solidity/lib/FHE.sol";

uint8 constant ENDINGS = 3;

library SealedSettlement {
    uint64 private constant WEIGHT_SCALE = 256;
    uint8 private constant WEIGHT_FLOOR = 32;

    struct Candidate {
        euint8 ending;
        euint64 floor;
        euint64 score;
    }

    function resolve(euint64[ENDINGS] storage ceilings, euint64[ENDINGS] storage floors)
        internal
        returns (euint8 ending, euint64 award)
    {
        Candidate memory best = _candidate(1, ceilings[0], floors[0]);
        for (uint8 i = 1; i < ENDINGS; i++) {
            best = _better(best, _candidate(i + 1, ceilings[i], floors[i]));
        }
        ending = best.ending;
        award = FHE.add(best.floor, FHE.mulDiv(best.score, _drawWeight(), WEIGHT_SCALE));
    }

    function _candidate(uint8 ending, euint64 ceiling, euint64 floor) private returns (Candidate memory) {
        ebool overlap = FHE.le(floor, ceiling);
        euint64 zero = FHE.asEuint64(0);
        euint64 surplus = FHE.add(FHE.sub(ceiling, floor), uint64(1));
        return Candidate({
            ending: FHE.select(overlap, FHE.asEuint8(ending), FHE.asEuint8(0)),
            floor: FHE.select(overlap, floor, zero),
            score: FHE.select(overlap, surplus, zero)
        });
    }

    function _better(Candidate memory best, Candidate memory next) private returns (Candidate memory) {
        ebool wins = FHE.gt(next.score, best.score);
        return Candidate({
            ending: FHE.select(wins, next.ending, best.ending),
            floor: FHE.select(wins, next.floor, best.floor),
            score: FHE.select(wins, next.score, best.score)
        });
    }

    function _drawWeight() private returns (euint64) {
        euint8 draw = FHE.randEuint8();
        euint8 narrowed = FHE.sub(draw, FHE.shr(draw, uint8(2)));
        return FHE.asEuint64(FHE.add(narrowed, WEIGHT_FLOOR));
    }
}
