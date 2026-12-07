# Wintermute Confidential WBTC

Morpho Vault V2 that lends WBTC on Ethereum. Zama pays an extra incentive in confidential ZAMA through Merkl to eligible depositors. [Morpho vault](https://app.morpho.org/ethereum/vault/0x3d5EcCb62974178236A768A7ef14D3ce468Fbe91/wintermute-confidential-wbtc) · [Zama campaign rules](https://www.zama.org/legal/zama-reward-campaign-rules)

| Field | Source |
| --- | --- |
| `tvlBtc` | On-chain `totalAssets()` in WBTC (8 decimals). |
| `lendingApy30d` | Realized 30d compounded growth of `convertToAssets(1e18)`, via `readShareGrowth`. Needs an archive RPC. |
| `zamaApr30d` | Mean of Merkl's hourly APR for the vault's ZAMA opportunity (`1180195578045120503`) over the last 720 full hours. Missing hours are skipped; fewer than 648 fails the run. |
| `rate` | `lendingApy30d + zamaApr30d`, labeled `apy`. This matches the headline Morpho shows (its `netApy` includes rewards). |

No Morpho GraphQL: it shuts down on 2027-01-29.

```sh
pnpm validate wintermute-confidential-wbtc
```
