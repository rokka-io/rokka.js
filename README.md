
# rokka.js [![NPM version][npm-version-image]][npm-url] [![Build Status][build-status-image]][build-status-url] [![Coverage][coverage-image]][coverage-url]

JavaScript client library for [rokka](https://rokka.io/).

rokka.js runs on node as well as [within the supported browsers](http://browserl.ist/?q=%3E0.1%25%2C+not+op_mini+all).

## Install

```bash
npm install rokka
```

## Usage

### Using the Rokka class (recommended)

```js
import { Rokka } from 'rokka'

const rokka = new Rokka({
  apiKey: 'apikey',                  // required for most operations
  apiHost: 'https://api.rokka.io',   // default: https://api.rokka.io
  apiVersion: 1,                     // default: 1
  renderHost: 'https://{organization}.rokka.io', // default: https://{organization}.rokka.io
  debug: false,                      // default: false
  transport: {
    requestTimeout: 30000,     // milliseconds to wait for rokka server response (default: 30000)
    retries: 10,               // number of retries when API response is 429 (default: 10)
    minTimeout: 1000,          // minimum milliseconds between retries (default: 1000)
    maxTimeout: 10000,         // maximum milliseconds between retries (default: 10000)
    randomize: true,           // randomize time between retries (default: true)
  }
})

const result = await rokka.sourceimages.list('myorg')
console.log(result)
```

### Using the factory function (backwards compatible)

```js
const rokka = require('rokka')({
  apiKey: 'apikey'
})

const result = await rokka.sourceimages.list('myorg')
console.log(result)
```

### Using in a browser via script tag (UMD)

```html
<script src="https://unpkg.com/rokka"></script>
<script>
  // Factory style
  const client = rokka({ apiKey: 'apikey' })

  // Class style
  const client2 = new rokka.Rokka({ apiKey: 'apikey' })
</script>
```

### Using a proxy

```js
import { HttpsProxyAgent } from 'https-proxy-agent'
import { Rokka } from 'rokka'

const rokka = new Rokka({
  apiKey: 'apikey',
  transport: { agent: new HttpsProxyAgent(proxy) }
})
```

## Documentation

<!-- DOCS -->

See [full API documentation](docs/api/) for detailed reference.

### Initialization

Creates the internal state object for the Rokka client.

```js
import { Rokka } from 'rokka'
const rokka = new Rokka({ apiKey: 'apikey' })
```

```js
const rokka = require('rokka')({ apiKey: 'apikey' })
```

### Users

#### `rokka.users.create(email, [organization=null])` → `Promise<RokkaResponse>`

Register a new user for the rokka service.

```js
const result = await rokka.users.create('user@example.org')
```

#### `rokka.users.getId()` → `Promise<string>`

Get user_id for current user

```js
const result = await rokka.users.getId()
```

### User

#### Authentication errors

Besides a plain 401, requests can fail with a 401 and one of these `error`
codes in the body (together with `invalid_authentication: true`):

- `key_expired` - the API key's `expires` date has passed
- `ip_not_allowed` - the request's IP is not in the key's `allowed_ips`
- `mfa_required` - an MFA key was used for something other than a token exchange
- `mfa_enrollment_required` - an MFA key was used, but TOTP isn't set up yet
- `totp_invalid` - the TOTP code was wrong or already used

`allowed_ips` and `expires` are enforced retroactively, they also apply to
JWT tokens which were minted from that key before the restriction was set.

#### Trusted keys

A user which only holds read-only roles (`read` / `upload` /
`sourceimages:read`) gets a 403 on all of its own key, user and membership
endpoints, so it can't even rotate its own keys. A key with `trusted: true`
(since 4.3.0) is exempt from that guard, which makes such a user
self-serviceable again. The flag is per key, so a published sibling key of
the same user stays locked down, and it grants no organization permissions.
Never hand a trusted key to end users.

#### `rokka.user.getId()` → `Promise<string>`

Get user_id for current user

```js
const result = await rokka.users.getId()
```

#### `rokka.user.get()` → `Promise<UserResponse>`

Get user object for current user

```js
const result = await rokka.user.get()
```

#### `rokka.user.listMemberships()` → `Promise<UserMembershipsResponse>`

List the organizations the current user is a member of

Returns one entry per organization, together with the roles the user has in it. Read-only and public API keys can't use this and get a 403.

There's no pagination, the API caps the result at 1000 memberships.

```js
const result = await rokka.user.listMemberships()
result.body.items.forEach(membership => {
  console.log(membership.organization, membership.roles)
})
```

#### `rokka.user.listApiKeys()` → `Promise<UserApiKeyListResponse>`

List Api Keys of the current user

```js
const result = await rokka.user.listApiKeys()
```

#### `rokka.user.addApiKey([comment=null], [options={}])` → `Promise<UserApiKeyResponse>`

Add Api Key to the current user

The response only contains the options you actually supplied, next to `id`, `api_key` and `comment`. This is the only place where the key value itself is returned, it can't be retrieved later on.

```js
const result = await rokka.user.addApiKey('some comment')
```

**A key which only works from some IPs and expires**

```js
const result = await rokka.user.addApiKey('ci key', {
  allowed_ips: ['192.168.0.5', '10.0.0.0/24'],
  expires: '2027-01-01T00:00:00+00:00'
})
```

**A key which can rotate the keys of a read-only user**

```js
const result = await rokka.user.addApiKey('deploy key', { trusted: true })
```

#### `rokka.user.patchApiKey(id, options, [queryParams={}])` → `Promise<UserApiKeyResponse>`

Update an Api Key of the current user

You can change the `requires_mfa` and `trusted` flags, the `allowed_ips` whitelist and the `expires` date. At least one of them has to be given, otherwise this rejects before doing a request. `allowed_ips: null` (or `[]`) clears the whitelist, `expires: null` clears the expiration date.

A key with `requires_mfa` can't be used directly anymore, it can only be exchanged for a JWT token together with a valid TOTP (MFA) code, see {@link getNewToken} and its `totp` parameter.

`allowed_ips` and `expires` are enforced retroactively, so restricting the very key you're authenticating this call with is refused with a 400 when it would lock you out right now. Pass `{force: true}` to override that, for example when setting up a key for a server on a different IP. The same guard applies to clearing `trusted` on the current key when that flag is the only reason this key may manage keys at all.

```js
const result = await rokka.user.patchApiKey(id, { requires_mfa: true })
```

**Restrict a key to some IPs, from another IP**

```js
const result = await rokka.user.patchApiKey(
  id,
  { allowed_ips: ['192.168.0.5'], expires: '2027-01-01T00:00:00+00:00' },
  { force: true }
)
```

**Remove both restrictions again**

```js
await rokka.user.patchApiKey(id, { allowed_ips: null, expires: null })
```

**Let a key of a read-only user rotate that user's keys**

```js
await rokka.user.patchApiKey(id, { trusted: true })
```

#### `rokka.user.deleteApiKey(id)` → `Promise<RokkaResponse>`

Delete Api Key from the current user

```js
await rokka.user.deleteApiKey(id)
```

#### `rokka.user.getCurrentApiKey()` → `Promise<UserApiKeyResponse>`

Get currently used Api Key

```js
const result = await rokka.user.getCurrentApiKey()
```

#### `rokka.user.listAdminApiKeys()` → `Promise<AdminApiKeysResponse>`

List the members and their Api Key metadata of all organizations you administrate

Returns one entry per organization and member, for every organization where the current user has the `admin:read` role (`admin` implicitly has it too). Only the key metadata is returned, never the key values or the organization's signing keys.

A `truncated: true` in the response means the result was cut off, because the current user has more than 1000 memberships or is a member of more than 50 organizations. There is no pagination or cursor to get the rest.

```js
const result = await rokka.user.listAdminApiKeys()
result.body.items.forEach(member => {
  console.log(member.organization, member.email, member.api_keys.length)
})
```

#### `rokka.user.getNewToken([apiKey], [queryParams={}])` → `Promise<UserKeyTokenResponse>`

Gets a new JWT token from the API.

You either provide an API Key or there's a valid JWT token registered to get a new JWT token.

```js
const result = await rokka.user.getNewToken(apiKey, {expires_in: 48 * 3600, renewable: true})
```

#### `rokka.user.getMfaTotp()` → `Promise<MfaTotpStatusResponse>`

Get the TOTP (MFA) state of the current user

```js
const result = await rokka.user.getMfaTotp()
console.log(result.body.state) // 'none' | 'pending' | 'active'
```

#### `rokka.user.setupMfaTotp()` → `Promise<MfaTotpSetupResponse>`

Start the TOTP (MFA) setup for the current user

Returns the secret and an `otpauth://` provisioning URI (for QR codes). The setup only becomes active once a first valid code is sent to {@link confirmMfaTotp}. Calling this again replaces an unconfirmed secret, it fails with a 409 when TOTP is already active.

```js
const result = await rokka.user.setupMfaTotp()
console.log(result.body.secret, result.body.provisioning_uri)
```

#### `rokka.user.confirmMfaTotp(totp)` → `Promise<MfaTotpStatusResponse>`

Confirm the TOTP (MFA) setup with a first valid code, activating it

```js
const result = await rokka.user.confirmMfaTotp('123456')
```

#### `rokka.user.disableMfaTotp(totp)` → `Promise<RokkaResponse>`

Disable TOTP (MFA) for the current user

Needs a valid current TOTP code. Also removes the `requires_mfa` flag from all API keys of the user.

```js
await rokka.user.disableMfaTotp('123456')
```

#### `rokka.user.getToken()` → `ApiToken`

Gets the currently registered JWT Token from the `apiTokenGetCallback` config function or null

#### `rokka.user.setToken(token)` → `Promise`

Sets a new JWT token with the `apiTokenSetCallback` function

#### `rokka.user.isTokenExpiring([withinNextSeconds=3600])` → `boolean`

Check if the registered JWT token is expiring within these amount of seconds (default: 3600)

#### `rokka.user.getTokenIsValidFor()` → `number`

How long a token is still valid for (just checking for expiration time)

### Billing

#### `rokka.billing.get(organization, [from], [to])` → `Promise<RokkaResponse>`

Retrieve statistics about the billing of an organization

If `from` and `to` are not specified, the API will return data for the last 30 days.

```js
const result = await rokka.billing.get('myorg', '2017-01-01', '2017-01-31')
```

### Organizations

#### `rokka.organizations.get(name)` → `Promise<RokkaResponse>`

Get a list of organizations.

```js
const result = await rokka.organizations.get('myorg')
```

#### `rokka.organizations.create(name, billingEmail, displayName)` → `Promise<RokkaResponse>`

Create an organization.

```js
const result = await rokka.organizations.create('myorg', 'billing@example.org', 'Organization Inc.')
```

#### `rokka.organizations.listSubOrganizations(organization, [options={}])` → `Promise<SubOrganizationsResponse>`

List the sub organizations of a master organization.

Sub organizations are the ones whose usage is aggregated onto the master organization's invoice. Needs the `admin` or `admin:read` role on the organization. The list is sorted by name and is not paginated.

rokka doesn't support nested master organizations, so asking this on an organization which is itself a sub organization returns an empty list. Use the returned `master_organization` to know which organization to ask instead.

```js
const result = await rokka.organizations.listSubOrganizations('mastername')
result.body.items.forEach(org => {
  console.log(org.name, org.display_name)
})
```

#### `rokka.organizations.setOption(organizationName, name, value)` → `Promise<RokkaResponse>`

Set a single organization option.

#### `rokka.organizations.setOptions(organizationName, options)` → `Promise<RokkaResponse>`

Update multiple organization options at once.

```js
const result = await rokka.organizations.setOptions('myorg', {
  protect_dynamic_stack: true,
  remote_basepath: 'https://example.com'
})
```

### Memberships

#### Roles

- `rokka.memberships.ROLES.READ` - read-only access
- `rokka.memberships.ROLES.WRITE` - read-write access
- `rokka.memberships.ROLES.UPLOAD` - upload-only access
- `rokka.memberships.ROLES.ADMIN` - administrative access
- `rokka.memberships.ROLES.ADMIN_READ` - read-only administrative access: everything
  `READ` grants, plus the organization's memberships, users and API key metadata,
  but no write access. `ADMIN` implicitly has it, `WRITE` does not
- `rokka.memberships.ROLES.SOURCEIMAGE_READ` - read-only access to source images
- `rokka.memberships.ROLES.SOURCEIMAGE_WRITE` - read-write access to source images
- `rokka.memberships.ROLES.SOURCEIMAGE_UNLOCK` - may unlock locked source images
- `rokka.memberships.ROLES.SOURCEIMAGES_DOWNLOAD_PROTECTED` - may download protected source images
- `rokka.memberships.ROLES.BILLING_READ` - read-only access to billing statistics

#### `rokka.memberships.create(organization, userId, roles, [comment])` → `Promise<RokkaResponse>`

Add a member to an organization.

```js
const result = await rokka.memberships.create('myorg', '613547f8-e26d-48f6-8a6a-552c18b1a290', [rokka.memberships.ROLES.WRITE], "An optional comment")
```

#### `rokka.memberships.delete(organization, userId)` → `Promise<RokkaResponse>`

Delete a member in an organization.

```js
await rokka.memberships.delete('myorg', '613547f8-e26d-48f6-8a6a-552c18b1a290')
```

#### `rokka.memberships.createWithNewUser(organization, roles, [comment], [apiKey])` → `Promise<RokkaResponse>`

Create a user and membership associated to this organization.

```js
const result = await rokka.memberships.createWithNewUser('myorg', [rokka.memberships.ROLES.READ], "New user for something")
```

**A read-only user which can still rotate its own keys**

```js
const result = await rokka.memberships.createWithNewUser(
  'myorg',
  [rokka.memberships.ROLES.READ],
  'CI user',
  { comment: 'initial key', trusted: true }
)
```

#### `rokka.memberships.list(organization)` → `Promise<RokkaResponse>`

Lists members in an organization.

```js
const result = await rokka.memberships.list('myorg')
```

#### `rokka.memberships.get(organization, userId)` → `Promise<RokkaResponse>`

Get info of a member in an organization.

```js
const result = await rokka.memberships.get('myorg', userId)
```

### Sourceimages

#### `rokka.sourceimages.list(organization, [params={}])` → `Promise<SourceimagesListResponse>`

Get a list of source images.

By default, listing sourceimages sorts them by created date descending.

Searching for images can be achieved using the `search` parameter. Supported are predefined fields like `height`, `name` etc. but also user metadata. If you search for user metadata, the field name has to be prefixed with `user:TYPE`. All fields are combined with an AND. OR/NOT is not possible.

The search also supports range and wildcard queries. Check out [the rokka documentation](https://rokka.io/documentation/references/searching-images.html) for more.

Sorting works with user metadata as well and can be passed as either an array or as a comma separated string.

```js
const result = await rokka.sourceimages.list('myorg')
```

**Searching for images**

```js
const search = {
  'user:int:id': '42',
  'height': '64'
}
const result = await rokka.sourceimages.list('myorg', { search: search })
```

**Searching in static metadata, eg for AI generated images**

```js
const search = {
  'static:boolean:content_credentials__ai_generated': 'true',
  'static:text:content_credentials__generator': 'gpt-image'
}
const result = await rokka.sourceimages.list('myorg', { search: search })
```

#### `rokka.sourceimages.downloadList(organization, [params={}])` → `Promise<RokkaDownloadResponse>`

Get a list of source images as zip. Same parameters as the `list` method

```js
const search = {
  'user:int:id': '42',
  'height': '64'
}
const result = await rokka.sourceimages.downloadList('myorg', { search: search })
```

#### `rokka.sourceimages.get(organization, hash, [queryParams={}])` → `Promise<RokkaResponse>`

Get information of a source image by hash.

```js
const result = await rokka.sourceimages.get('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a')
```

#### `rokka.sourceimages.getWithBinaryHash(organization, binaryHash)` → `Promise<RokkaResponse>`

Get information of a source image by its binary hash.

```js
const result = await rokka.sourceimages.getWithBinaryHash('myorg', 'b23e17047329b417d3902dc1a5a7e158a3ee822a')
```

#### `rokka.sourceimages.download(organization, hash)` → `Promise<RokkaDownloadResponse>`

Download image by hash, returns a Stream

```js
const result = await rokka.sourceimages.download('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a')
```

#### `rokka.sourceimages.downloadAsBuffer(organization, hash)` → `Promise<RokkaDownloadAsBufferResponse>`

Download image by hash, returns a Buffer

```js
const result = await rokka.sourceimages.downloadAsBuffer('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a')
```

#### `rokka.sourceimages.autolabel(organization, hash)` → `Promise<RokkaResponse>`

Autolabels an image.

You need to be a paying customer to be able to use this.

```js
const result = await rokka.sourceimages.autolabel('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a')
```

#### `rokka.sourceimages.autodescription(organization, hash, languages, [force=false])` → `Promise<RokkaResponse>`

Autodescribes an image. Can be used for alt attributes in img tags.

You need to be a paying customer to be able to use this.

```js
const result = await rokka.sourceimages.autodescription('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a', ['en', 'de'], false)
```

#### `rokka.sourceimages.contentCredentials(organization, hash)` → `Promise<ContentCredentialsResponse>`

Read the C2PA / Content Credentials of an image.

Content Credentials tell you whether an image declares itself as AI generated, ChatGPT/DALL-E images for example embed such a signed manifest.

rokka reads them automatically on every upload, so you usually don't need this. It re-reads the original uploaded file (re-encoding an image strips its manifest) and refreshes the `content_credentials` static metadata block, which is useful after rokka's detection improved.

```js
const result = await rokka.sourceimages.contentCredentials('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a')
const credentials = result.body.static_metadata?.content_credentials
if (credentials?.ai_generated) {
  console.log('AI generated by', credentials.generator)
}
```

You can also search for it, see {@link list}. Note that the search values have to be strings, `'true'` and not `true`:

```js
const result = await rokka.sourceimages.list('myorg', {
  search: { 'static:boolean:content_credentials__ai_generated': 'true' }
})
```

#### `rokka.sourceimages.create(organization, fileName, binaryData, [metadata=null], [options={}])` → `Promise<RokkaResponse>`

Upload an image.

```js
const file = require('fs').createReadStream('picture.png')
const result = await rokka.sourceimages.create('myorg', 'picture.png', file)
```

With directly adding metadata:

```js
rokka.sourceimages.create('myorg', 'picture.png', file, {'meta_user': {'foo': 'bar'}})
```

#### `rokka.sourceimages.createByUrl(organization, url, [metadata=null], [options={}])` → `Promise<RokkaResponse>`

Upload an image by url.

```js
const result = await rokka.sourceimages.createByUrl('myorg', 'https://rokka.rokka.io/dynamic/f4d3f334ba90d2b4b00e82953fe0bf93e7ad9912.png')
```

With directly adding metadata:

```js
rokka.sourceimages.createByUrl('myorg', 'https://rokka.rokka.io/dynamic/f4d3f334ba90d2b4b00e82953fe0bf93e7ad9912.png', {'meta_user': {'foo': 'bar'}})
```

#### `rokka.sourceimages.delete(organization, hash)` → `Promise<RokkaResponse>`

Delete image by hash.

```js
await rokka.sourceimages.delete('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a')
```

#### `rokka.sourceimages.deleteWithBinaryHash(organization, binaryHash)` → `Promise<RokkaResponse>`

Delete source images by its binary hash.

```js
await rokka.sourceimages.deleteWithBinaryHash('myorg', 'b23e17047329b417d3902dc1a5a7e158a3ee822a')
```

#### `rokka.sourceimages.restore(organization, hash)` → `Promise<RokkaResponse>`

Restore image by hash.

```js
await rokka.sourceimages.restore('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a')
```

#### `rokka.sourceimages.copy(organization, hash, destinationOrganization, [overwrite=true])` → `Promise<RokkaResponse>`

Copy image by hash to another organization.

```js
await rokka.sourceimages.copy('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a', 'anotherorg', true)
```

#### `rokka.sourceimages.copyAll(organization, hashes, destinationOrganization, [overwrite=true])` → `Promise<RokkaResponse>`

Copy multiple images to another organization.

```js
await rokka.sourceimages.copyAll('myorg', ['hash1', 'hash2'], 'anotherorg', true)
```

#### `rokka.sourceimages.invalidateCache(organization, hash)` → `Promise<RokkaResponse>`

Invalidate the CDN cache for a source image.

See [the caching documentation](https://rokka.io/documentation/references/caching.html) for more information.

```js
await rokka.sourceimages.invalidateCache('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a')
```

#### `rokka.sourceimages.invalidateCaches(organization, hashes, options)` → `Promise<InvalidateCachesResponse>`

Invalidate the CDN and render caches of several source images (up to 100).

Only for paid accounts. One call takes the images in order, as many as the CDN takes at once and the organization's hourly limit allows (both counted in CDN paths, one per stack and options an image was rendered with). The rest comes back in `pending`, with `retryAfter`, the seconds to wait before invalidating those. A `429` (nothing could be done now) or `503` (the CDN refused) resolves the same way.

With `maxWait` (seconds), it waits that long at most and calls again with `pending` until nothing is left.

See [the caching documentation](https://rokka.io/documentation/guides/render-caches-and-invalidation.html#deleting-images-and-stacks) for more information.

```js
const result = await rokka.sourceimages.invalidateCaches('myorg', ['c421f4e8cefe0fd3aab22832f51e85bacda0a47a', '9f13a2'], { maxWait: 300 })
console.log(result.body.done, result.body.pending)
```

#### `rokka.sourceimages.setProtected(organization, hash, isProtected, [options={}])` → `Promise<RokkaResponse>`

Set the protected status of a source image.

Important! Returns a different hash, if the protected status changes

```js
const result = await rokka.sourceimages.setProtected('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a', true, {
  deletePrevious: false
})
```

#### `rokka.sourceimages.setLocked(organization, hash, isLocked)` → `Promise<RokkaResponse>`

Set the locked status of a source image. Locked images cannot be deleted.

```js
const result = await rokka.sourceimages.setLocked('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a', true)
```

#### Dynamic metadata

See [the dynamic metadata documentation](https://rokka.io/documentation/references/dynamic-metadata.html) for
more information.

#### `rokka.sourceimages.setSubjectArea(organization, hash, coords, [options={}])` → `Promise<RokkaResponse>`

Set the subject area of a source image.

The [subject area of an image](https://rokka.io/documentation/references/dynamic-metadata.html#subject-area) is used when applying the [crop operation](https://rokka.io/documentation/references/operations.html#crop) with the `auto` anchor to center the cropping box around the subject area.

```js
const result = await rokka.sourceimages.setSubjectArea('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a', {
  x: 100,
  y: 100,
  width: 50,
  height: 50
}, {
  deletePrevious: false
})
```

#### `rokka.sourceimages.removeSubjectArea(organization, hash, [options={}])` → `Promise<RokkaResponse>`

Removes the subject area from a source image.

```js
await rokka.sourceimages.removeSubjectArea('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a')
```

#### `rokka.sourceimages.addDynamicMetaData(organization, hash, name, data, [options={}])` → `Promise<RokkaResponse>`

Add/set dynamic metadata to an image

See [the dynamic metadata chapter](https://rokka.io/documentation/references/dynamic-metadata.html) for details.

```js
const result = await rokka.sourceimages.addDynamicMetaData('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a', 'crop_area', {
  x: 100,
  y: 100,
  width: 50,
  height: 50
}, {
  deletePrevious: false
})
```

#### `rokka.sourceimages.deleteDynamicMetaData(organization, hash, name, [options={}])` → `Promise<RokkaResponse>`

Delete dynamic metadata of an image

See [the dynamic metadata chapter](https://rokka.io/documentation/references/dynamic-metadata.html) for details.

```js
await rokka.sourceimages.deleteDynamicMetaData('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a', 'crop_area', {
  deletePrevious: false
})
```

#### `rokka.sourceimages.putName(organization, hash, name)` → `Promise<RokkaResponse>`

Change the name of a source image.

```js
const result = await rokka.sourceimages.putName('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a', name)
```

### Sourceimages meta

#### User metadata

See [the user metadata documentation](https://rokka.io/documentation/references/user-metadata.html)
for more information.

#### `rokka.sourceimages.meta.get(organization, hash)` → `Promise<RokkaResponse>`

Get all user metadata for a source image.

See [the user metadata documentation](https://rokka.io/documentation/references/user-metadata.html) for an explanation.

```js
const result = await rokka.sourceimages.meta.get('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a')
```

#### `rokka.sourceimages.meta.set(organization, hash, field, value)` → `Promise<RokkaResponse>`

Set a single user metadata field on a source image.

See [the user metadata documentation](https://rokka.io/documentation/references/user-metadata.html) for an explanation.

```js
await rokka.sourceimages.meta.set('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a', 'somefield', 'somevalue')
```

#### `rokka.sourceimages.meta.add(organization, hash, data)` → `Promise<RokkaResponse>`

Add user metadata to a source image.

See [the user metadata documentation](https://rokka.io/documentation/references/user-metadata.html) for an explanation.

```js
const result = await rokka.sourceimages.meta.add('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a', {
  somefield: 'somevalue',
  'int:some_number': 0,
  'delete_this': null
})
```

#### `rokka.sourceimages.meta.replace(organization, hash, data)` → `Promise<RokkaResponse>`

Replace user metadata of a source image with the passed data.

See [the user metadata documentation](https://rokka.io/documentation/references/user-metadata.html) for an explanation.

```js
const result = await rokka.sourceimages.meta.replace('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a', {
  somefield: 'somevalue',
  'int:some_number': 0
})
```

#### `rokka.sourceimages.meta.delete(organization, hash, [field=null])` → `Promise<RokkaResponse>`

Replace user metadata of a source image with the passed data.

See [the user metadata documentation](https://rokka.io/documentation/references/user-metadata.html) for an explanation.

```js
await rokka.sourceimages.meta.delete('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a')
```

If the third parameter (field) is specified, it will just delete this field.

### Sourceimages alias

#### Source Images alias

See [the usource image alias documentation](https://rokka.io/documentation/references/source-images-aliases.html)
for more information.

#### `rokka.sourceimages.alias.create(organization, alias, data, [params={}])` → `Promise<RokkaResponse>`

Adds an alias to a source image.

See [the source image alias documentation](https://rokka.io/documentation/references/source-images-aliases.html) for an explanation.

```js
const result = await rokka.sourceimages.alias.create('myorg', 'myalias', {
  hash: 'somehash',
})
```

#### `rokka.sourceimages.alias.get(organization, alias)` → `Promise<RokkaResponse>`

Get an alias.

#### `rokka.sourceimages.alias.delete(organization, alias)` → `Promise<RokkaResponse>`

Delete an alias.

#### `rokka.sourceimages.alias.invalidateCache(organization, alias)` → `Promise<RokkaResponse>`

Invalidate the CDN cache for an alias.

### Operations

#### Available operations

- `rokka.operations.resize(width, height, options = {})`
- `rokka.operations.autorotate(options = {})`
- `rokka.operations.rotate(angle, options = {})`
- `rokka.operations.dropshadow(options = {})`
- `rokka.operations.trim(options = {})`
- `rokka.operations.crop(width, height, options = {})`
- `rokka.operations.noop()`
- `rokka.operations.composition(width, height, mode, options = {})`
- `rokka.operations.blur(sigma, radius)`

Please refer to the
[rokka API documentation](https://rokka.io/documentation/references/operations.html)

#### `rokka.operations.list()` → `Promise<RokkaResponse>`

Get a list of available stack operations.

```js
const result = await rokka.operations.list()
```

### Stackoptions

#### `rokka.stackoptions.get()` → `Promise<RokkaResponse>`

Returns a json-schema like definition of options which can be set on a stack.

```js
const result = await rokka.stackoptions.get()
```

### Stacks

#### `rokka.stacks.list(organization, [limit=null], [offset=null])` → `Promise<RokkaResponse>`

Get a list of available stacks.

```js
const result = await rokka.stacks.list('myorg')
```

#### `rokka.stacks.get(organization, name)` → `Promise<RokkaResponse>`

Get details about a stack.

```js
const result = await rokka.stacks.get('myorg', 'mystack')
```

#### `rokka.stacks.create(organization, name, stackConfig, [params={}])` → `Promise<RokkaResponse>`

Create a new stack.

The signature of this method changed in 0.27.

Using a single stack operation object (without an enclosing array) as the 3rd parameter (stackConfig) is since version 0.27.0 not supported anymore.

```js
const operations = [
  rokka.operations.rotate(45),
  rokka.operations.resize(100, 100)
]

// stack options are optional
const options = {
  'jpg.quality': 80,
  'webp.quality': 80
}

// stack expressions are optional
const expressions = [
  rokka.expressions.default('options.dpr > 2', { 'jpg.quality': 60, 'webp.quality': 60 })
]

// query params are optional
const queryParams = { overwrite: true }
const result = await rokka.stacks.create(
  'test',
  'mystack',
  { operations, options, expressions },
  queryParams
)
```

#### `rokka.stacks.delete(organization, name)` → `Promise<RokkaResponse>`

Delete a stack.

```js
await rokka.stacks.delete('myorg', 'mystack')
```

#### `rokka.stacks.invalidateCache(organization, name)` → `Promise<RokkaResponse>`

Invalidate the CDN cache for a stack.

See [the caching documentation](https://rokka.io/documentation/references/caching.html) for more information.

```js
await rokka.stacks.invalidateCache('myorg', 'mystack')
```

### Render

#### `rokka.render.getUrl(organization, hash, format, stack, [options])` → `string`

Get URL for rendering an image.

If you just need this function in a browser, you can also use [rokka-render.js](https://github.com/rokka-io/rokka-render.js)

```js
rokka.render.getUrl('myorg', 'c421f4e8cefe0fd3aab22832f51e85bacda0a47a', 'png', 'mystack')
```

#### `rokka.render.getUrlFromUrl(rokkaUrl, stack, [options={}])` → `string`

Get URL for rendering an image from a rokka render URL.

If you just need this function in a browser, you can also use [rokka-render.js](https://github.com/rokka-io/rokka-render.js)

```js
rokka.render.getUrlFromUrl('https://myorg.rokka.io/dynamic/c421f4e8cefe0fd3aab22832f51e85bacda0a47a.png', 'mystack')
```

#### `rokka.render.imagesByAlbum(organization, album, [options])` → `Promise<RokkaResponse>`

Get image hashes and some other info belonging to a album (from metadata: user:array:albums)

```js
rokka.render.imagesByAlbum('myorg', 'Albumname', { favorites })
```

#### `rokka.render.signUrl(url, signKey, options)` → `string`

Signs a Rokka URL with an option valid until date.

It also rounds up the date to the next 5 minutes (300 seconds) to improve CDN caching, can be changed

#### `rokka.render.signUrlWithOptions(url, signKey, options)` → `string`

Signs a rokka URL with a sign key and optional signature options.

#### `rokka.render.addStackVariables(url, variables, [removeSafeUrlFromQuery=false])` → `Promise`

Adds stack variables to a rokka URL in a safe way

Uses the v query parameter, if a variable shouldn't be in the path

If you just need this function in a browser, you can also use [rokka-render.js](https://github.com/rokka-io/rokka-render.js)

### Stats

#### `rokka.stats.get(organization, [from=null], [to=null])` → `Promise<RokkaResponse>`

Retrieve statistics about an organization.

If `from` and `to` are not specified, the API will return data for the last 30 days.

```js
const result = await rokka.stats.get('myorg', '2017-01-01', '2017-01-31')
```

### Request

#### `rokka.request.request(path, [method='GET'], [body=null])` → `Promise<RokkaResponse>`

Does an authenticated request for any path to the Rokka API

### Utils

#### `rokka.utils.signUrl(organization, url, [options={}])` → `Promise<RokkaResponse>`

Sign a URL using the server-side signing endpoint.

This is useful when you don't have access to the signing key on the client side but want to generate signed URLs.

See [the signing URLs documentation](https://rokka.io/documentation/references/signing-urls.html) for more information.

```js
const result = await rokka.utils.signUrl('myorg', 'https://myorg.rokka.io/dynamic/abc123.jpg')
console.log(result.body.signed_url)
```

<!-- ENDDOCS -->

## Deploying to npm

To publish a new version of rokka.js to npm:

1. **Update the version** in `package.json`

2. **Run tests** to ensure everything works:

   ```bash
   npm test
   ```

3. **Build the distribution files**:

   ```bash
   npm run compile
   ```

4. **Update the changelog** (if applicable)

5. **Commit and tag the release**:

   ```bash
   git add .
   git commit -m "chore: release vX.Y.Z"
   git tag vX.Y.Z
   git push origin master --tags
   ```

6. **Publish to npm**:

   ```bash
   npm publish
   ```

**Note:** You need to be logged in to npm (`npm login`) and have publish rights to the `rokka` package.

[npm-url]: https://npmjs.com/package/rokka
[npm-version-image]: https://img.shields.io/npm/v/rokka.svg?style=flat-square

[build-status-url]: https://github.com/rokka-io/rokka.js/actions/workflows/main.yml
[build-status-image]: https://github.com/rokka-io/rokka.js/actions/workflows/main.yml/badge.svg

[coverage-url]: https://coveralls.io/github/rokka-io/rokka.js?branch=master
[coverage-image]: https://img.shields.io/coveralls/rokka-io/rokka.js/master.svg?style=flat-square
