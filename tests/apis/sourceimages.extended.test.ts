import { rokka } from '../mockServer'
import nock from 'nock'

describe('sourceimages extended', () => {
  afterEach(() => {
    nock.cleanAll()
  })

  describe('sourceimages.autolabel', () => {
    it('calls autolabel endpoint', async () => {
      nock('https://api.rokka.io')
        .post('/sourceimages/myorg/abc123/autolabel')
        .reply(200, {
          labels: ['cat', 'animal', 'pet'],
        })

      const resp = await rokka().sourceimages.autolabel('myorg', 'abc123')

      expect(resp.body.labels).toEqual(['cat', 'animal', 'pet'])
    })
  })

  describe('sourceimages.autodescription', () => {
    it('calls autodescription endpoint with languages', async () => {
      nock('https://api.rokka.io')
        .post('/sourceimages/myorg/abc123/autodescription', {
          languages: ['en', 'de'],
          force: false,
        })
        .reply(200, {
          descriptions: {
            en: 'A cat sitting on a couch',
            de: 'Eine Katze sitzt auf einem Sofa',
          },
        })

      const resp = await rokka().sourceimages.autodescription(
        'myorg',
        'abc123',
        ['en', 'de'],
        false,
      )

      expect(resp.body.descriptions.en).toBe('A cat sitting on a couch')
      expect(resp.body.descriptions.de).toBe('Eine Katze sitzt auf einem Sofa')
    })

    it('forces regeneration when force is true', async () => {
      nock('https://api.rokka.io')
        .post('/sourceimages/myorg/abc123/autodescription', {
          languages: ['en'],
          force: true,
        })
        .reply(200, {
          descriptions: {
            en: 'Updated description',
          },
        })

      const resp = await rokka().sourceimages.autodescription(
        'myorg',
        'abc123',
        ['en'],
        true,
      )

      expect(resp.body.descriptions.en).toBe('Updated description')
    })
  })

  describe('sourceimages.createByUrl', () => {
    it('creates image from URL', async () => {
      nock('https://api.rokka.io')
        .post('/sourceimages/myorg', body => {
          // Body is multipart form data containing url[0]
          return (
            body.includes('name="url[0]"') &&
            body.includes('https://example.com/image.jpg')
          )
        })
        .reply(200, {
          total: 1,
          items: [
            {
              hash: 'abc123def456',
              short_hash: 'abc123',
              name: 'image.jpg',
              format: 'jpg',
            },
          ],
        })

      const resp = await rokka().sourceimages.createByUrl(
        'myorg',
        'https://example.com/image.jpg',
      )

      expect(resp.body.items[0].hash).toBe('abc123def456')
    })

    it('creates image from URL with metadata', async () => {
      nock('https://api.rokka.io')
        .post('/sourceimages/myorg', body => {
          // Body is multipart form data containing url[0] and meta_user[0]
          return (
            body.includes('name="url[0]"') &&
            body.includes('https://example.com/image.jpg') &&
            body.includes('name="meta_user[0]"') &&
            body.includes('{"foo":"bar"}')
          )
        })
        .reply(200, {
          total: 1,
          items: [
            {
              hash: 'abc123def456',
              user_metadata: { foo: 'bar' },
            },
          ],
        })

      const resp = await rokka().sourceimages.createByUrl(
        'myorg',
        'https://example.com/image.jpg',
        { meta_user: { foo: 'bar' } },
      )

      expect(resp.body.items[0].user_metadata?.foo).toBe('bar')
    })
  })

  describe('sourceimages.setProtected', () => {
    it('sets image as protected', async () => {
      nock('https://api.rokka.io')
        .put('/sourceimages/myorg/abc123/options/protected')
        .query({ deletePrevious: 'false' })
        .reply(200, {
          hash: 'newHash123',
          protected: true,
        })

      const resp = await rokka().sourceimages.setProtected(
        'myorg',
        'abc123',
        true,
      )

      expect(resp.body.protected).toBe(true)
    })

    it('unsets protected with deletePrevious option', async () => {
      nock('https://api.rokka.io')
        .put('/sourceimages/myorg/abc123/options/protected')
        .query({ deletePrevious: 'true' })
        .reply(200, {
          hash: 'abc123',
          protected: false,
        })

      const resp = await rokka().sourceimages.setProtected(
        'myorg',
        'abc123',
        false,
        { deletePrevious: true },
      )

      expect(resp.body.protected).toBe(false)
    })
  })

  describe('sourceimages.setLocked', () => {
    it('locks an image', async () => {
      nock('https://api.rokka.io')
        .put('/sourceimages/myorg/abc123/options/locked')
        .reply(200, {
          hash: 'abc123',
          locked: true,
        })

      const resp = await rokka().sourceimages.setLocked('myorg', 'abc123', true)

      expect(resp.body.locked).toBe(true)
    })

    it('unlocks an image', async () => {
      nock('https://api.rokka.io')
        .put('/sourceimages/myorg/abc123/options/locked')
        .reply(200, {
          hash: 'abc123',
          locked: false,
        })

      const resp = await rokka().sourceimages.setLocked(
        'myorg',
        'abc123',
        false,
      )

      expect(resp.body.locked).toBe(false)
    })
  })

  describe('sourceimages.setSubjectArea', () => {
    it('sets subject area', async () => {
      nock('https://api.rokka.io')
        .put('/sourceimages/myorg/abc123/meta/dynamic/subject_area', {
          x: 100,
          y: 100,
          width: 50,
          height: 50,
        })
        .query({ deletePrevious: 'false' })
        .reply(200, {
          hash: 'newHash456',
          dynamic_metadata: {
            subject_area: { x: 100, y: 100, width: 50, height: 50 },
          },
        })

      const resp = await rokka().sourceimages.setSubjectArea(
        'myorg',
        'abc123',
        { x: 100, y: 100, width: 50, height: 50 },
      )

      expect(resp.body.dynamic_metadata.subject_area).toEqual({
        x: 100,
        y: 100,
        width: 50,
        height: 50,
      })
    })

    it('sets subject area with deletePrevious', async () => {
      nock('https://api.rokka.io')
        .put('/sourceimages/myorg/abc123/meta/dynamic/subject_area')
        .query({ deletePrevious: 'true' })
        .reply(200, {
          hash: 'abc123',
        })

      const resp = await rokka().sourceimages.setSubjectArea(
        'myorg',
        'abc123',
        { x: 0, y: 0, width: 100, height: 100 },
        { deletePrevious: true },
      )

      expect(resp.statusCode).toBe(200)
    })
  })

  describe('sourceimages.removeSubjectArea', () => {
    it('removes subject area', async () => {
      nock('https://api.rokka.io')
        .delete('/sourceimages/myorg/abc123/meta/dynamic/subject_area')
        .query({ deletePrevious: 'false' })
        .reply(200, {
          hash: 'newHash789',
        })

      const resp = await rokka().sourceimages.removeSubjectArea(
        'myorg',
        'abc123',
      )

      expect(resp.statusCode).toBe(200)
    })
  })

  describe('sourceimages.addDynamicMetaData', () => {
    it('adds crop_area dynamic metadata', async () => {
      nock('https://api.rokka.io')
        .put('/sourceimages/myorg/abc123/meta/dynamic/crop_area', {
          x: 10,
          y: 20,
          width: 200,
          height: 150,
        })
        .query({ deletePrevious: 'false' })
        .reply(200, {
          hash: 'newHash',
          dynamic_metadata: {
            crop_area: { x: 10, y: 20, width: 200, height: 150 },
          },
        })

      const resp = await rokka().sourceimages.addDynamicMetaData(
        'myorg',
        'abc123',
        'crop_area',
        { x: 10, y: 20, width: 200, height: 150 },
        {},
      )

      expect(resp.body.dynamic_metadata.crop_area).toEqual({
        x: 10,
        y: 20,
        width: 200,
        height: 150,
      })
    })

    it('adds version dynamic metadata', async () => {
      nock('https://api.rokka.io')
        .put('/sourceimages/myorg/abc123/meta/dynamic/version', {
          text: 'v2.0',
        })
        .query({ deletePrevious: 'false' })
        .reply(200, {
          hash: 'newHash',
          dynamic_metadata: {
            version: { text: 'v2.0' },
          },
        })

      const resp = await rokka().sourceimages.addDynamicMetaData(
        'myorg',
        'abc123',
        'version',
        { text: 'v2.0' },
        {},
      )

      expect(resp.body.dynamic_metadata.version.text).toBe('v2.0')
    })

    it('sends keepHash when set', async () => {
      nock('https://api.rokka.io')
        .put('/sourceimages/myorg/abc123/meta/dynamic/crop_area', {
          x: 10,
          y: 20,
          width: 200,
          height: 150,
        })
        .query({ keepHash: 'true', deletePrevious: 'false' })
        .reply(200, { hash: 'sameHash' })

      const resp = await rokka().sourceimages.addDynamicMetaData(
        'myorg',
        'abc123',
        'crop_area',
        { x: 10, y: 20, width: 200, height: 150 },
        { keepHash: true },
      )

      expect(resp.statusCode).toBe(200)
    })
  })

  describe('sourceimages.deleteDynamicMetaData', () => {
    it('deletes dynamic metadata', async () => {
      nock('https://api.rokka.io')
        .delete('/sourceimages/myorg/abc123/meta/dynamic/crop_area')
        .query({ deletePrevious: 'false' })
        .reply(200, {
          hash: 'newHash',
        })

      const resp = await rokka().sourceimages.deleteDynamicMetaData(
        'myorg',
        'abc123',
        'crop_area',
        {},
      )

      expect(resp.statusCode).toBe(200)
    })

    it('sends keepHash when set', async () => {
      nock('https://api.rokka.io')
        .delete('/sourceimages/myorg/abc123/meta/dynamic/crop_area')
        .query({ keepHash: 'true', deletePrevious: 'false' })
        .reply(200, { hash: 'sameHash' })

      const resp = await rokka().sourceimages.deleteDynamicMetaData(
        'myorg',
        'abc123',
        'crop_area',
        { keepHash: true },
      )

      expect(resp.statusCode).toBe(200)
    })
  })

  describe('sourceimages.putName', () => {
    it('updates image name', async () => {
      nock('https://api.rokka.io')
        .put('/sourceimages/myorg/abc123/name', '"new-image-name.jpg"')
        .reply(204)

      const resp = await rokka().sourceimages.putName(
        'myorg',
        'abc123',
        'new-image-name.jpg',
      )

      expect(resp.statusCode).toBe(204)
    })
  })

  describe('sourceimages.copyAll', () => {
    it('copies multiple images to another organization', async () => {
      nock('https://api.rokka.io')
        .post('/sourceimages/myorg/copy', ['hash1', 'hash2', 'hash3'])
        .matchHeader('Destination', 'targetorg')
        .reply(200, {
          copied: 3,
        })

      const resp = await rokka().sourceimages.copyAll(
        'myorg',
        ['hash1', 'hash2', 'hash3'],
        'targetorg',
      )

      expect(resp.body.copied).toBe(3)
    })

    it('copies without overwrite', async () => {
      nock('https://api.rokka.io')
        .post('/sourceimages/myorg/copy')
        .matchHeader('Destination', 'targetorg')
        .matchHeader('Overwrite', 'F')
        .reply(200, {
          copied: 2,
          existing: 1,
        })

      const resp = await rokka().sourceimages.copyAll(
        'myorg',
        ['hash1', 'hash2'],
        'targetorg',
        false,
      )

      expect(resp.body.copied).toBe(2)
    })
  })

  describe('sourceimages.copy (POST proxy)', () => {
    it('copies a single image via POST to /copy', async () => {
      nock('https://api.rokka.io')
        .post('/sourceimages/myorg/abc123/copy')
        .matchHeader('Destination', 'targetorg')
        .reply(201, {})

      const resp = await rokka().sourceimages.copy(
        'myorg',
        'abc123',
        'targetorg',
      )

      expect(resp.statusCode).toBe(201)
    })

    it('sends Overwrite: F when overwrite is false', async () => {
      nock('https://api.rokka.io')
        .post('/sourceimages/myorg/abc123/copy')
        .matchHeader('Destination', 'targetorg')
        .matchHeader('Overwrite', 'F')
        .reply(412, {})

      const resp: any = await rokka()
        .sourceimages.copy('myorg', 'abc123', 'targetorg', false)
        .catch(e => e)

      expect(resp.statusCode).toBe(412)
    })
  })

  describe('sourceimages.invalidateCache', () => {
    it('invalidates cache for an image', async () => {
      nock('https://api.rokka.io')
        .delete('/sourceimages/myorg/abc123/cache')
        .reply(200, {})

      const resp = await rokka().sourceimages.invalidateCache('myorg', 'abc123')

      expect(resp.statusCode).toBe(200)
    })
  })

  describe('sourceimages.invalidateCaches', () => {
    it('makes one call and returns what is pending', async () => {
      nock('https://api.rokka.io')
        .post('/sourceimages/myorg/cache/delete', ['abc123', 'def456', 'nope'])
        .reply(
          200,
          {
            items: ['/stack/abc123*'],
            done: ['abc123'],
            pending: ['def456'],
            invalid: ['nope'],
          },
          { 'Retry-After': '12' },
        )

      const resp = await rokka().sourceimages.invalidateCaches('myorg', [
        'abc123',
        'def456',
        'nope',
      ])

      expect(resp.statusCode).toBe(200)
      expect(resp.body).toEqual({
        items: ['/stack/abc123*'],
        done: ['abc123'],
        pending: ['def456'],
        invalid: ['nope'],
        retryAfter: 12,
      })
    })

    it('calls again with pending until nothing is left', async () => {
      nock('https://api.rokka.io')
        .post('/sourceimages/myorg/cache/delete', ['abc123', 'def456'])
        .reply(
          200,
          {
            items: ['/a/abc123*'],
            done: ['abc123'],
            pending: ['def456'],
            invalid: [],
          },
          { 'Retry-After': '0' },
        )
        .post('/sourceimages/myorg/cache/delete', ['def456'])
        .reply(200, {
          items: ['/a/def456*'],
          done: ['def456'],
          pending: [],
          invalid: [],
        })

      const resp = await rokka().sourceimages.invalidateCaches(
        'myorg',
        ['abc123', 'def456'],
        { maxWait: 60 },
      )

      expect(resp.body).toEqual({
        items: ['/a/abc123*', '/a/def456*'],
        done: ['abc123', 'def456'],
        pending: [],
        invalid: [],
        retryAfter: null,
      })
    })

    it('resolves a 429 with pending instead of waiting too long', async () => {
      nock('https://api.rokka.io')
        .post('/sourceimages/myorg/cache/delete')
        .reply(
          429,
          {
            status: 'too many requests',
            done: [],
            pending: ['abc123'],
            invalid: [],
          },
          { 'Retry-After': '1800' },
        )

      const resp = await rokka().sourceimages.invalidateCaches(
        'myorg',
        ['abc123'],
        { maxWait: 60 },
      )

      expect(resp.statusCode).toBe(429)
      expect(resp.body.pending).toEqual(['abc123'])
      expect(resp.body.retryAfter).toBe(1800)
    })

    it('rejects other errors', async () => {
      nock('https://api.rokka.io')
        .post('/sourceimages/myorg/cache/delete')
        .reply(403, { error: { message: 'paying customers only' } })

      const resp: any = await rokka()
        .sourceimages.invalidateCaches('myorg', ['abc123'])
        .catch(e => e)

      expect(resp.statusCode).toBe(403)
    })
  })

  describe('sourceimages.contentCredentials', () => {
    it('posts to the contentcredentials endpoint and returns the source image', async () => {
      nock('https://api.rokka.io')
        .post('/sourceimages/myorg/abc123/contentcredentials')
        .reply(200, {
          hash: 'abc123',
          name: 'ai.png',
          static_metadata: {
            content_credentials: {
              present: true,
              ai_generated: true,
              digital_source_type:
                'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia',
              generator: 'gpt-image',
              signed_by: 'OpenAI OpCo, LLC',
              validation_state: 'Valid',
            },
          },
        })

      const resp = await rokka().sourceimages.contentCredentials(
        'myorg',
        'abc123',
      )

      const credentials = resp.body.static_metadata?.content_credentials
      expect(credentials?.present).toBe(true)
      expect(credentials?.ai_generated).toBe(true)
      expect(credentials?.generator).toBe('gpt-image')
      expect(credentials?.signed_by).toBe('OpenAI OpCo, LLC')
    })

    it('sends no body and no query params', async () => {
      nock('https://api.rokka.io')
        .post(
          '/sourceimages/myorg/abc123/contentcredentials',
          body => body === '' || body === undefined,
        )
        .reply(200, { hash: 'abc123' })

      const resp = await rokka().sourceimages.contentCredentials(
        'myorg',
        'abc123',
      )

      expect(resp.body.hash).toBe('abc123')
    })

    it('handles an image without a readable manifest', async () => {
      nock('https://api.rokka.io')
        .post('/sourceimages/myorg/abc123/contentcredentials')
        .reply(200, {
          hash: 'abc123',
          // the whole key is omitted when there's no readable manifest
          static_metadata: { exif: {} },
        })

      const resp = await rokka().sourceimages.contentCredentials(
        'myorg',
        'abc123',
      )

      expect(resp.body.static_metadata?.content_credentials).toBeUndefined()
    })
  })

  describe('sourceimages.list with a content credentials search', () => {
    it('passes the boolean search key through', async () => {
      nock('https://api.rokka.io')
        .get('/sourceimages/myorg')
        .query({ 'static:boolean:content_credentials__ai_generated': 'true' })
        .reply(200, { total: 0, items: [], cursor: '', links: {} })

      const resp = await rokka().sourceimages.list('myorg', {
        search: { 'static:boolean:content_credentials__ai_generated': 'true' },
      })

      expect(resp.body.total).toBe(0)
    })

    it('passes a text search on the generator through', async () => {
      nock('https://api.rokka.io')
        .get('/sourceimages/myorg')
        .query({ 'static:text:content_credentials__generator': 'gpt-image' })
        .reply(200, { total: 0, items: [], cursor: '', links: {} })

      const resp = await rokka().sourceimages.list('myorg', {
        search: { 'static:text:content_credentials__generator': 'gpt-image' },
      })

      expect(resp.body.total).toBe(0)
    })
  })

  describe('sourceimages.downloadList', () => {
    it('downloads list of images as zip', async () => {
      nock('https://api.rokka.io')
        .get('/sourceimages/myorg/download')
        .reply(200, 'zip-binary-data', {
          'content-type': 'application/zip',
        })

      const resp = await rokka().sourceimages.downloadList('myorg')

      expect(resp.statusCode).toBe(200)
    })

    it('downloads filtered list', async () => {
      nock('https://api.rokka.io')
        .get('/sourceimages/myorg/download')
        .query({ limit: 10, height: '100' })
        .reply(200, 'zip-binary-data')

      const resp = await rokka().sourceimages.downloadList('myorg', {
        limit: 10,
        search: { height: '100' },
      })

      expect(resp.statusCode).toBe(200)
    })
  })
})
