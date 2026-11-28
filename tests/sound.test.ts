import assert from 'node:assert/strict'
import { test } from 'node:test'
import { songShapes } from '../web/sound.ts'

test('every song is four bars of sixteenths and its drum loop fits the bar', () => {
  for (const [track, shape] of Object.entries(songShapes())) {
    assert.equal(shape.steps, 64, track)
    for (const length of shape.voices) assert.equal(length, 64, track)
    assert.equal(64 % shape.drums, 0, track)
  }
})
