import assert from "node:assert/strict";
import { test } from "node:test";

import {
  meanHourlyApr,
  type AprRecord,
} from "../adapters/wintermute-confidential-wbtc/merkl.js";

const HOUR = 3600;
const START = 1_794_000_000 - (1_794_000_000 % HOUR);
const END = START + 720 * HOUR;

const hours = (count: number, avg: (i: number) => number): AprRecord[] =>
  Array.from({ length: count }, (_, i) => ({
    timestamp: String(START + i * HOUR),
    avg: avg(i),
    hasUntrustedContribution: false,
  }));

test("averages over the hours present, skipping gaps", () => {
  const records = hours(720, (i) => (i < 360 ? 4 : 6)).filter(
    (_, i) => i % 25 !== 0,
  );
  const { aprPct, observedHours } = meanHourlyApr(records, START, END);
  assert.equal(observedHours, 691);
  assert.ok(Math.abs(aprPct - 5) < 0.01, `apr ${aprPct}`);
});

test("ignores records outside the window", () => {
  const records = [
    ...hours(700, () => 5),
    { timestamp: END, avg: 99 },
    { timestamp: START - HOUR, avg: 99 },
  ];
  assert.equal(meanHourlyApr(records, START, END).aprPct, 5);
});

test("fails when too much of the window is missing", () => {
  assert.throws(
    () => meanHourlyApr(hours(600, () => 5), START, END),
    /only 600 of 720/,
  );
});

test("fails on an untrusted or negative hour", () => {
  const untrusted = hours(720, () => 5);
  untrusted[10] = { ...untrusted[10]!, hasUntrustedContribution: true };
  assert.throws(() => meanHourlyApr(untrusted, START, END), /untrusted/);

  const negative = hours(720, () => 5);
  negative[10] = { ...negative[10]!, avg: -1 };
  assert.throws(() => meanHourlyApr(negative, START, END), /invalid APR/);
});
