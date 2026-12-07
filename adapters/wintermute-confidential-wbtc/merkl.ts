import { get } from "../../src/core/utils/http.js";
import * as math from "../../src/core/utils/math.js";

const HOUR = 3600;
const WINDOW_HOURS = 30 * 24;
// Merkl's hourly series has gaps (692 of 720 hours on 2026-12-07); a mean
// over most of the window is still the 30d figure. Fewer than this many
// hours means the feed itself is broken.
const MIN_HOURS = 648;
// Merkl's ZAMA campaign on the public vault.
const OPPORTUNITY = "1180195578045120503";
const PAGE_SIZE = 200;

export interface AprRecord {
  timestamp: string | number;
  avg: number;
  hasUntrustedContribution?: boolean;
}

export interface MeanApr {
  aprPct: number;
  observedHours: number;
}

/** Mean of the hourly APRs in [start, end), ignoring absent hours. */
export function meanHourlyApr(
  records: AprRecord[],
  start: number,
  end: number,
): MeanApr {
  const byHour = new Map<number, number>();
  for (const record of records) {
    const time = Number(record.timestamp);
    if (!Number.isSafeInteger(time) || time < start || time >= end) continue;
    if (!Number.isFinite(record.avg) || record.avg < 0) {
      throw new Error(`Merkl: invalid APR ${record.avg} at ${time}`);
    }
    if (record.hasUntrustedContribution) {
      throw new Error(`Merkl: untrusted APR at ${time}`);
    }
    byHour.set(time, record.avg);
  }
  if (byHour.size < MIN_HOURS) {
    throw new Error(
      `Merkl: only ${byHour.size} of ${WINDOW_HOURS} hourly ZAMA APRs, need ${MIN_HOURS}`,
    );
  }
  return {
    aprPct: math.div(math.add(...byHour.values()), byHour.size),
    observedHours: byHour.size,
  };
}

/** Trailing 30d mean of Merkl's hourly ZAMA APR, ending at the last full hour. */
export async function getZamaApr30d(): Promise<MeanApr> {
  const end = Math.floor(Date.now() / 1000 / HOUR) * HOUR;
  const start = end - WINDOW_HOURS * HOUR;
  const url =
    `https://api.merkl.xyz/v4/opportunities/${OPPORTUNITY}/apr-records` +
    `?from=${start}&to=${end - 1}&grain=HOUR&items=${PAGE_SIZE}`;
  const records: AprRecord[] = [];
  for (let page = 0; page < 10; page++) {
    const batch = await get<AprRecord[]>(`${url}&page=${page}`);
    if (!Array.isArray(batch)) throw new Error("Merkl: invalid APR page");
    records.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  return meanHourlyApr(records, start, end);
}
