/**
 * Wintermute Confidential WBTC (Morpho Vault V2) adapter.
 *
 * TVL:  on-chain `totalAssets()`.
 * Rate: realized 30d WBTC share-price APY plus Merkl's 30d mean ZAMA
 *       incentive APR, labeled apy.
 */
import {
  defineAdapter,
  ethereum,
  math,
  readShareGrowth,
  requirePositive,
} from "@bitcoinyield/adapters";
import { getZamaApr30d } from "./merkl.js";

const VAULT = "0x3d5EcCb62974178236A768A7ef14D3ce468Fbe91";
const WBTC_DECIMALS = 8;
const ONE_SHARE = 10n ** 18n;

export default defineAdapter({
  slug: "wintermute-confidential-wbtc",
  name: "Wintermute Confidential WBTC",
  url: `https://app.morpho.org/ethereum/vault/${VAULT}/wintermute-confidential-wbtc`,
  category: "lending",
  custody: "self",
  requires: { rpc: ["ethereum"], apis: ["api.merkl.xyz"] },

  async fetch() {
    const [totalAssets, growth, zama] = await Promise.all([
      ethereum.getClient().readContract({
        address: VAULT,
        abi: ethereum.erc4626VaultAbi,
        functionName: "totalAssets",
      }),
      readShareGrowth({
        client: ethereum.getClient(),
        address: VAULT,
        abi: ethereum.erc4626VaultAbi,
        functionName: "convertToAssets",
        args: [ONE_SHARE],
        windowDays: 30,
        decimals: WBTC_DECIMALS,
      }),
      getZamaApr30d(),
    ]);

    if (!growth.hasBaseline) {
      throw new Error(
        "Wintermute vault share-price history unavailable on this RPC; need archive access for the 30d window",
      );
    }
    const tvlBtc = requirePositive(
      math.fromUnits(totalAssets as bigint, WBTC_DECIMALS),
      "totalAssets",
    );

    return [
      {
        symbol: "WBTC",
        tvlBtc,
        rate: math.add(growth.apy, zama.aprPct),
        rateType: "apy",
        metadata: {
          vaultAddress: VAULT,
          lendingApy30d: growth.apy,
          zamaApr30d: zama.aprPct,
          zamaObservedHours: zama.observedHours,
          sharePrice: growth.sharePriceNow,
          sharePrice30dAgo: growth.sharePriceThen,
          windowDays: growth.elapsedDays,
          rateSource: "onchain-30d-share-price-apy+merkl-30d-zama-apr",
        },
      },
    ];
  },
});
