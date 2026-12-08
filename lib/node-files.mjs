/**
 * teamwork node-file reading: realpath boundary, 64KB truncation, BOM/UTF-16
 * compatibility and binary rejection for /api/node (T21/T22/T29/T41/T67).
 *
 * Contract (PLAN v2 §1.10.2 / §1.11.3; visual spec §7.2.1):
 *   - every requested path is resolved and must stay inside <archive>/<node>;
 *   - default read cap DSH_TEAMWORK_MAX_BYTES (65536) with truncated:true;
 *   - full=1 raises the read cap to DSH_TEAMWORK_FULL_MAX_BYTES (8 MiB default),
 *     above which the route answers 413 too-large;
 *   - binary files answer 415 binary-unsupported (T29 image preview is not v1);
 *   - BOM (UTF-8) and UTF-16 LE/BE files are decoded, never shown as mojibake.
 *
 * COPIED-FROM: architecture spec §1.10.2/§1.11.3;
 *              architecture spec T22/T41/T29/T67;
 *              R1 §B.7(a) realpath boundary knowledge (implementation written for v2)
 * copy-date: 2026-11-19 (v2 B3)
 */
import { closeSync, openSync, readSync, realpathSync, statSync } from 'node:fs'
import { isAbsolute, join, relative } from 'node:path'

/** Extension-based binary classification (fast path; NUL sniff is the second gate). */
export const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.ico', '.pdf',
  '.zip', '.gz', '.7z', '.rar', '.pyc', '.pyo', '.bin', '.exe', '.dll',
  '.woff', '.woff2', '.ttf', '.otf', '.mp3', '.mp4', '.wav', '.webm',
  '.xlsx', '.docx', '.pptx', '.sqlite', '.db',
])

/** Default page cap for /api/node (matches DSH_TEAMWORK_MAX_BYTES default). */
export const DEFAULT_MAX_BYTES = 65536

/** Hard cap for /api/node?full=1 (matches DSH_TEAMWORK_FULL_MAX_BYTES default). */
export const DEFAULT_HARD_MAX_BYTES = 8 * 1024 * 1024

/** Structured file-read failure with a route error code. */
export class NodeFileError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'NodeFileError'
    this.code = code
  }
}

/** True when the fragment is a single safe path segment (no separators / dots). */
export function isSafeSegment(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 260) return false
  if (value === '.' || value === '..') return false
  if (value.includes('/') || value.includes('\\') || value.includes('\0')) return false
  if (isAbsolute(value)) return false
  return true
}

/** Resolve realpath and assert it stays inside the base realpath. */
function realpathInside(baseReal, candidateRaw) {
  let candidate
  try {
    candidate = realpathSync(candidateRaw)
  } catch {
    throw new NodeFileError('file-not-found', 'file not found: ' + candidateRaw)
  }
  const rel = relative(baseReal, candidate)
  if (rel.startsWith('..') || isAbsolute(rel)) {
    throw new NodeFileError('path-escape', 'path escapes the archive node directory')
  }
  return candidate
}

/** Read at most byteCount bytes from a file. */
function readPrefix(filePath, byteCount) {
  const length = Math.max(0, Math.trunc(byteCount))
  if (length === 0) return Buffer.alloc(0)
  const descriptor = openSync(filePath, 'r')
  try {
    const buffer = Buffer.alloc(length)
    const read = readSync(descriptor, buffer, 0, length, 0)
    return read === length ? buffer : buffer.subarray(0, read)
  } finally {
    closeSync(descriptor)
  }
}

/** BOM-aware decode: UTF-8 / UTF-16 LE / UTF-16 BE, default UTF-8. */
export function decodeText(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return { text: buffer.subarray(3).toString('utf8'), encoding: 'utf-8-bom' }
  }
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return { text: buffer.subarray(2).toString('utf16le'), encoding: 'utf-16le' }
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    const swapped = Buffer.from(buffer.subarray(2))
    swapped.swap16()
    return { text: swapped.toString('utf16le'), encoding: 'utf-16be' }
  }
  return { text: buffer.toString('utf8'), encoding: 'utf-8' }
}

/** NUL byte in the first 8 KiB means binary for preview purposes. */
function looksBinary(buffer) {
  const limit = Math.min(buffer.length, 8192)
  for (let index = 0; index < limit; index += 1) {
    if (buffer[index] === 0) return true
  }
  return false
}

/** Count newline-terminated lines. */
export function countLines(text) {
  if (text.length === 0) return 0
  let count = 1
  for (let index = 0; index < text.length; index += 1) {
    if (text.charCodeAt(index) === 10) count += 1
  }
  return count
}

/**
 * Trim a raw read prefix to a safe text boundary:
 *   - UTF-16 LE/BE BOM: keep an even byte cut (never split a code unit);
 *   - otherwise: back off to the last complete UTF-8 sequence.
 * @param {Buffer} buffer raw prefix
 * @returns {Buffer} boundary-safe prefix
 */
export function trimReadBoundary(buffer) {
  if (buffer.length === 0) return buffer
  const isUtf16Le = buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe
  const isUtf16Be = buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff
  if (isUtf16Le === true || isUtf16Be === true) {
    const cut = buffer.length % 2 === 0 ? buffer.length : buffer.length - 1
    return buffer.subarray(0, cut)
  }
  return trimToUtf8Boundary(buffer)
}

/**
 * Trim a byte buffer back to the last complete UTF-8 sequence so truncation
 * never splits a multi-byte character (P3-06: content bytes <= readCap).
 * @param {Buffer} buffer raw prefix
 * @returns {Buffer} boundary-safe prefix
 */
export function trimToUtf8Boundary(buffer) {
  if (buffer.length === 0) return buffer
  let cut = buffer.length
  const decoder = new TextDecoder('utf-8', { fatal: true })
  while (cut > 0) {
    try {
      decoder.decode(buffer.subarray(0, cut))
      return buffer.subarray(0, cut)
    } catch (error) {
      cut -= 1
    }
  }
  return buffer.subarray(0, 0)
}

/**
 * Read one node file for the detail/file tab.
 * @param {{ archiveDir: string, dirForDisplay?: string, node: string, file: string, maxBytes?: number, full?: boolean, hardMaxBytes?: number }} request
 * @returns {object} /api/node payload (schemaVersion … content)
 */
export function readNodeFile(request) {
  const archiveDir = String(request.archiveDir)
  const nodeName = request.node
  const fileName = request.file
  if (!isSafeSegment(nodeName)) throw new NodeFileError('path-escape', 'invalid node name')
  if (!isSafeSegment(fileName)) throw new NodeFileError('path-escape', 'invalid file name')
  let baseReal
  try {
    baseReal = realpathSync(archiveDir)
  } catch {
    throw new NodeFileError('file-not-found', 'archive directory is not readable')
  }
  let nodeReal
  try {
    nodeReal = realpathInside(baseReal, join(baseReal, nodeName))
  } catch {
    throw new NodeFileError('file-not-found', 'node directory not found: ' + nodeName)
  }
  let nodeStat
  try {
    nodeStat = statSync(nodeReal)
  } catch {
    throw new NodeFileError('file-not-found', 'node directory not found: ' + nodeName)
  }
  if (!nodeStat.isDirectory()) throw new NodeFileError('file-not-found', 'node path is not a directory: ' + nodeName)
  const fileReal = realpathInside(nodeReal, join(nodeReal, fileName))
  let stat
  try {
    stat = statSync(fileReal)
  } catch {
    throw new NodeFileError('file-not-found', fileName)
  }
  if (!stat.isFile()) throw new NodeFileError('file-not-found', fileName + ' is not a regular file')
  const extension = fileName.includes('.') ? fileName.slice(fileName.lastIndexOf('.')).toLowerCase() : ''
  if (BINARY_EXTENSIONS.has(extension)) {
    throw new NodeFileError('binary-unsupported', 'binary file preview is not supported: ' + fileName)
  }
  const defaultCap = Number.isFinite(request.maxBytes) && request.maxBytes > 0 ? Math.trunc(request.maxBytes) : DEFAULT_MAX_BYTES
  const hardCap = Number.isFinite(request.hardMaxBytes) && request.hardMaxBytes > 0 ? Math.trunc(request.hardMaxBytes) : DEFAULT_HARD_MAX_BYTES
  if (stat.size > hardCap) {
    throw new NodeFileError('too-large', 'file is larger than the ' + hardCap + ' byte hard cap')
  }
  const full = request.full === true
  const readCap = full ? hardCap : Math.min(defaultCap, hardCap)
  const rawHead = readPrefix(fileReal, Math.min(stat.size, readCap))
  // Truncation is byte-based, but the returned text must never split a UTF-8
  // character (a 64KB cut inside a multi-byte char used to add a replacement
  // char, +1 UTF-8 byte). Back off to the last complete sequence instead.
  const head = trimReadBoundary(rawHead)
  const truncated = !full && stat.size > readCap
  const headDecoded = decodeText(head)
  // BOM-marked UTF-16 is text even though its ASCII range contains NUL bytes;
  // only BOM-less content falls back to the NUL sniff (T22/BOM compatibility).
  const textEncoding = headDecoded.encoding === 'utf-16le' || headDecoded.encoding === 'utf-16be' || headDecoded.encoding === 'utf-8-bom'
  if (textEncoding !== true && looksBinary(head)) {
    throw new NodeFileError('binary-unsupported', 'binary content detected: ' + fileName)
  }
  let content = headDecoded.text
  let totalChars = content.length
  let totalLines = countLines(content)
  if (truncated) {
    const whole = decodeText(readPrefix(fileReal, stat.size)).text
    totalChars = whole.length
    totalLines = countLines(whole)
  }
  return {
    schemaVersion: 1,
    dir: typeof request.dirForDisplay === 'string' ? request.dirForDisplay : archiveDir,
    name: nodeName,
    file: fileName,
    bytes: stat.size,
    mtime: new Date(stat.mtimeMs).toISOString(),
    truncated,
    contentType: extension === '.md' ? 'text/markdown' : 'text/plain',
    content,
    encoding: headDecoded.encoding,
    contentChars: content.length,
    totalChars,
    lines: countLines(content),
    totalLines,
    maxBytes: readCap,
  }
}
