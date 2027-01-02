// Request validation. Every body is parsed with these schemas before it reaches SQL.
import { z } from 'zod';
import { challengeIds } from './catalog.ts';

const challengeId = z.enum(challengeIds as [string, ...string[]]);
// Accept times from 2020 up to five minutes in the future (clock skew).
const timestamp = z.iso.datetime({ offset: true }).refine(v => {
  const t = Date.parse(v);
  return t >= Date.UTC(2020, 0, 1) && t <= Date.now() + 5 * 60 * 1000;
}, 'time out of range');
const finite = z.number(); // JSON cannot carry NaN or Infinity
const label = (max: number) => z.string().trim().min(1).max(max);

export const importBody = z.object({
  importId: z.uuid(),
  items: z.array(z.object({ challengeId, solvedAt: timestamp.nullable() }).strict()).max(500),
}).strict();

export const solveBody = z.object({ solvedAt: timestamp }).strict();

const environment = z.object({
  userAgent: z.string().max(400),
  hardwareConcurrency: z.number().int().min(0).max(1024).nullable(),
  engine: z.literal('webassembly'),
  wasmModuleBytes: z.number().int().min(1).max(10_000_000),
  engineSha256: z.string().regex(/^[0-9a-f]{64}$/),
}).strict();

const dotVariant = z.enum(['FP32', 'FP64', 'FP32 in, FP64 sum']);
const dotRun = z.object({
  kind: z.literal('dot-benchmark'),
  config: z.object({
    sizes: z.array(z.number().int().min(1).max(1 << 20)).min(1).max(8),
    batchesPerVariant: z.number().int().min(1).max(50),
    minBatchMs: finite.min(0).max(1000),
    variants: z.array(dotVariant).min(1).max(3),
    datasets: z.array(z.enum(['positive', 'cancelling', 'zero-sum'])).max(3),
    accuracySize: z.number().int().min(1).max(1 << 20),
    generator: z.literal('lcg32'),
  }).strict(),
  results: z.object({
    timing: z.array(z.object({
      n: z.number().int().min(1).max(1 << 20), variant: dotVariant, callsPerBatch: z.number().int().min(1),
      medianNs: finite.nonnegative(), q1Ns: finite.nonnegative(), q3Ns: finite.nonnegative(),
      minNs: finite.nonnegative(), maxNs: finite.nonnegative(),
    }).strict()).min(1).max(24),
    accuracy: z.array(z.object({
      dataset: z.enum(['positive', 'cancelling', 'zero-sum']), n: z.number().int().min(1).max(1 << 20), variant: dotVariant,
      result: finite, reference: finite, absoluteError: finite.nonnegative(),
      relativeError: finite.nonnegative().nullable(), scaledError: finite.nonnegative(),
    }).strict()).max(9),
  }).strict(),
  seed: z.literal(20250101),
  units: z.object({ time: z.literal('ns per call'), error: z.literal('dimensionless') }).strict(),
});

const common = z.object({
  clientRunId: z.uuid(),
  title: label(120),
  environment,
  runtime: label(200),
  measuredAt: timestamp,
});
export const runBody = dotRun.extend(common.shape).strict();
export type RunBody = z.infer<typeof runBody>;

export const runId = z.uuid();
