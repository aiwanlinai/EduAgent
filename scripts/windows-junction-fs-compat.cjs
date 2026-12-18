'use strict'

// Some Windows Node builds create and follow directory junctions at the OS
// level while fs.lstat/readlink report them as ordinary directories. DSH uses
// those APIs to recognize its profile links. Normalize that view before DSH
// imports node:fs so junction-backed profiles work on those Node builds too.
const fs = require('node:fs')
const fsp = require('node:fs/promises')
const path = require('node:path')
const { fileURLToPath } = require('node:url')
const { syncBuiltinESMExports } = require('node:module')

if (process.platform === 'win32') {
  const originalLstatSync = fs.lstatSync
  const originalLstat = fs.lstat
  const originalReadlinkSync = fs.readlinkSync
  const originalReadlink = fs.readlink
  const originalPromiseLstat = fsp.lstat
  const originalPromiseReadlink = fsp.readlink

  function pathString(value) {
    if (typeof value === 'string') return value
    if (value instanceof URL) return fileURLToPath(value)
    if (Buffer.isBuffer(value)) return value.toString()
    return undefined
  }

  function junctionTarget(value) {
    const input = pathString(value)
    if (input === undefined) return undefined
    try {
      const resolved = fs.realpathSync.native(input)
      if (path.resolve(resolved).toLowerCase() !== path.resolve(input).toLowerCase()) return resolved
    } catch {}
    return undefined
  }

  function normalizeStat(stat, value) {
    if (!stat || typeof stat.isSymbolicLink !== 'function' || stat.isSymbolicLink() || !stat.isDirectory()) return stat
    if (junctionTarget(value) === undefined) return stat
    try {
      stat.isSymbolicLink = () => true
      stat.isDirectory = () => false
      stat.mode = typeof stat.mode === 'bigint' ? (stat.mode & 0o7777n) | 0o120000n : (stat.mode & 0o7777) | 0o120000
    } catch {}
    return stat
  }

  fs.lstatSync = function lstatSync(value, options) {
    return normalizeStat(originalLstatSync.call(this, value, options), value)
  }

  fs.lstat = function lstat(value, options, callback) {
    if (typeof options === 'function') {
      callback = options
      options = undefined
    }
    return originalLstat.call(this, value, options, (error, stat) => callback(error, error ? undefined : normalizeStat(stat, value)))
  }

  fs.readlinkSync = function readlinkSync(value, options) {
    try {
      return originalReadlinkSync.call(this, value, options)
    } catch (error) {
      if (error?.code === 'EINVAL') {
        const target = junctionTarget(value)
        if (target !== undefined) return target
      }
      throw error
    }
  }

  fs.readlink = function readlink(value, options, callback) {
    if (typeof options === 'function') {
      callback = options
      options = undefined
    }
    return originalReadlink.call(this, value, options, (error, target) => {
      if (error?.code === 'EINVAL') {
        const repaired = junctionTarget(value)
        if (repaired !== undefined) return callback(null, repaired)
      }
      return callback(error, target)
    })
  }

  fsp.lstat = async function lstat(value, options) {
    return normalizeStat(await originalPromiseLstat.call(this, value, options), value)
  }

  fsp.readlink = async function readlink(value, options) {
    try {
      return await originalPromiseReadlink.call(this, value, options)
    } catch (error) {
      if (error?.code === 'EINVAL') {
        const target = junctionTarget(value)
        if (target !== undefined) return target
      }
      throw error
    }
  }

  syncBuiltinESMExports()
}
