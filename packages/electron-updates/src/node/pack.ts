import { lstat, open, readdir, readlink, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';
import { CHUNKING, chunkFile } from '../chunker.js';
import { indexName, type IndexChunk, type UpdateIndex } from '../updateIndex.js';
import { sha512File } from '../signing.js';

/** Quality 4 favors release speed; throughput has not been measured. */
const BROTLI_QUALITY = 4;
/** Preserve permission bits without file-type bits. */
const MODE_MASK = 0o777;
const compress = (data: Buffer): Buffer => brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY } });

/**
 * Chunks absent from the previous release first, the rest in its pack order. Each release repeats this, so packs run
 * newest to oldest and an update from any recent version reads mostly one leading range.
 */
function newestFirst<T extends { chunk: IndexChunk }>(packed: T[], previous?: UpdateIndex): T[] {
  const offsets = new Map(previous?.chunks.map((c) => [c.hash, c.offset]));
  /** Before every previous offset. */
  const NEW = -1;
  return [...packed].sort((a, b) => (offsets.get(a.chunk.hash) ?? NEW) - (offsets.get(b.chunk.hash) ?? NEW));
}

/** `previous` orders a bundle's pack only; without it chunks follow path order. Installer and AppImage packs are the files themselves. */
export async function buildIndex(source: string, platform: string, arch: string, dist: string, previous?: UpdateIndex): Promise<UpdateIndex> {
  const directory = (await lstat(source)).isDirectory();
  const index: UpdateIndex = { format: 1, chunking: CHUNKING, pack: directory ? `update-${platform}-${arch}.pack` : basename(source), chunks: [], entries: [] };
  const unique = new Map<string, number>();
  const packed: { chunk: IndexChunk; file: string; at: number }[] = [];
  async function walk(file: string, path: string): Promise<void> {
    const stat = await lstat(file);
    if (stat.isSymbolicLink()) {
      index.entries.push({ type: 'symlink', path, target: await readlink(file) });
    } else if (stat.isDirectory()) {
      index.entries.push({ type: 'dir', path, mode: stat.mode & MODE_MASK });
    } else if (stat.isFile()) {
      const refs: number[] = [];
      for (const c of await chunkFile(file)) {
        let ref = directory ? unique.get(c.hash) : undefined;
        if (ref === undefined) {
          ref = index.chunks.length;
          const chunk: IndexChunk = { hash: c.hash, offset: c.offset, size: c.length, length: c.length, compressed: false };
          index.chunks.push(chunk);
          if (directory) packed.push({ chunk, file, at: c.offset });
          unique.set(c.hash, ref);
        }
        refs.push(ref);
      }
      index.entries.push({ type: 'file', path, mode: stat.mode & MODE_MASK, size: stat.size, sha512: await sha512File(file), chunks: refs });
    } else throw new Error(`unsupported update source: ${file}`);
  }
  /** Sets each chunk's place in the pack as it is written. */
  async function writePack(): Promise<void> {
    const pack = await open(join(dist, index.pack), 'w');
    let offset = 0;
    try {
      for (const { chunk, file, at } of newestFirst(packed, previous)) {
        const data = Buffer.alloc(chunk.length);
        const input = await open(file, 'r');
        try { await input.read(data, 0, data.length, at); } finally { await input.close(); }
        const small = compress(data);
        chunk.compressed = small.length < data.length;
        const bytes = chunk.compressed ? small : data;
        chunk.offset = offset;
        chunk.size = bytes.length;
        await pack.writeFile(bytes);
        offset += bytes.length;
      }
    } finally { await pack.close(); }
  }
  const paths: { file: string; path: string }[] = [];
  async function collect(file: string, path: string): Promise<void> {
    paths.push({ file, path });
    if ((await lstat(file)).isDirectory()) {
      for (const name of await readdir(file)) await collect(join(file, name), `${path}/${name}`);
    }
  }
  await collect(source, basename(source));
  paths.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  for (const entry of paths) await walk(entry.file, entry.path);
  if (directory) await writePack();
  await writeFile(join(dist, indexName(platform, arch)), compress(Buffer.from(JSON.stringify(index))));
  return index;
}
