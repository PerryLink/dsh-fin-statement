import assert from 'node:assert/strict'

// ---------------------------------------------------------------------------
// DSH tool schema subset mirror
//
// DSH accepts a documented JSON Schema subset for tool parameter and output
// schemas: one scalar `type` per node (or exact-one `oneOf`), object
// `properties`/`required`/boolean `additionalProperties`, array `items`,
// type-correct scalar `enum`/`const`, plus annotations. These helpers mirror
// that subset so schema drift fails in unit tests. The checkout's real
// validator is also exercised by the manual probe recorded in the README.
// ---------------------------------------------------------------------------

export const SUPPORTED_SCHEMA_KEYS = new Set([
  'type', 'oneOf', 'properties', 'required', 'additionalProperties', 'items',
  'enum', 'const', 'description', 'title', 'default', 'examples',
])
const CONSTRAINT_KEYWORDS = ['type', 'oneOf', 'properties', 'required', 'additionalProperties', 'items', 'enum', 'const']
const SCALAR_TYPES = new Set(['object', 'array', 'string', 'number', 'integer', 'boolean', 'null'])

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function assertSupportedSchema(schema, path = 'schema') {
  assert.ok(isPlainObject(schema), `${path} must be a schema object`)
  for (const key of Object.keys(schema)) {
    assert.ok(SUPPORTED_SCHEMA_KEYS.has(key), `${path} uses unsupported keyword "${key}"`)
  }
  assert.ok(schema.type !== undefined || schema.oneOf !== undefined, `${path} must declare type or oneOf`)
  if (schema.type !== undefined) {
    assert.ok(SCALAR_TYPES.has(schema.type), `${path}.type must be one scalar type`)
  }
  if (schema.oneOf !== undefined) {
    assert.ok(Array.isArray(schema.oneOf) && schema.oneOf.length >= 2, `${path}.oneOf needs at least two branches`)
    for (const keyword of CONSTRAINT_KEYWORDS) {
      if (keyword === 'oneOf') continue
      assert.ok(!(keyword in schema), `${path}.${keyword} is not supported beside oneOf`)
    }
    schema.oneOf.forEach((branch, index) => assertSupportedSchema(branch, `${path}.oneOf[${index}]`))
  }
  if (schema.properties !== undefined) {
    assert.equal(schema.type, 'object', `${path}.properties requires type object`)
    for (const [key, child] of Object.entries(schema.properties)) {
      assertSupportedSchema(child, `${path}.properties.${key}`)
    }
  }
  if (schema.required !== undefined) {
    assert.equal(schema.type, 'object', `${path}.required requires type object`)
    assert.ok(Array.isArray(schema.required))
    for (const key of schema.required) {
      assert.ok(schema.properties && key in schema.properties, `${path}.required names undeclared property "${key}"`)
    }
  }
  if (schema.additionalProperties !== undefined) {
    assert.equal(schema.type, 'object', `${path}.additionalProperties requires type object`)
    assert.equal(typeof schema.additionalProperties, 'boolean', `${path}.additionalProperties must be boolean`)
  }
  if (schema.items !== undefined) {
    assert.equal(schema.type, 'array', `${path}.items requires type array`)
    assertSupportedSchema(schema.items, `${path}.items`)
  }
  if (schema.enum !== undefined) {
    assert.ok(Array.isArray(schema.enum) && schema.enum.length > 0, `${path}.enum must be a non-empty array`)
    for (const item of schema.enum) {
      assert.ok(item === null || ['string', 'number', 'boolean'].includes(typeof item), `${path}.enum must be scalar`)
      if (schema.type === 'string') assert.equal(typeof item, 'string', `${path}.enum must match type string`)
      if (schema.type === 'number' || schema.type === 'integer') assert.equal(typeof item, 'number', `${path}.enum must match numeric type`)
      if (schema.type === 'boolean') assert.equal(typeof item, 'boolean', `${path}.enum must match type boolean`)
    }
  }
  if (schema.const !== undefined) {
    assert.ok(schema.const === null || ['string', 'number', 'boolean'].includes(typeof schema.const), `${path}.const must be scalar`)
  }
}

/** Reject values DSH cannot carry losslessly (non-finite, -0, undefined, sparse arrays, exotic objects). */
export function assertLosslessJson(value, path = 'value') {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), `${path} must be finite, got ${value}`)
    assert.ok(!Object.is(value, -0), `${path} must not be -0`)
    return
  }
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      assert.ok(Object.hasOwn(value, index), `${path}[${index}] must be present (dense array)`)
      assertLosslessJson(value[index], `${path}[${index}]`)
    }
    return
  }
  if (typeof value === 'object') {
    const prototype = Object.getPrototypeOf(value)
    assert.ok(prototype === Object.prototype || prototype === null, `${path} must be a plain object`)
    for (const key of Object.keys(value)) assertLosslessJson(value[key], `${path}.${key}`)
    return
  }
  assert.fail(`${path} is not lossless JSON (type ${typeof value})`)
}

export function validateValue(schema, value, path = 'value') {
  if (schema.oneOf !== undefined) {
    let matched = 0
    for (const branch of schema.oneOf) {
      try {
        validateValue(branch, value, path)
        matched += 1
      } catch { /* try the next branch */ }
    }
    assert.equal(matched, 1, `${path} must match exactly one oneOf branch`)
    return
  }
  if (schema.enum !== undefined) assert.ok(schema.enum.includes(value), `${path} must be one of ${JSON.stringify(schema.enum)}`)
  if (schema.const !== undefined) assert.deepEqual(value, schema.const, `${path} must equal const`)
  if (schema.type !== undefined) {
    switch (schema.type) {
      case 'object':
        assert.ok(value !== null && typeof value === 'object' && !Array.isArray(value), `${path} must be an object`)
        break
      case 'array':
        assert.ok(Array.isArray(value), `${path} must be an array`)
        break
      case 'string':
        assert.equal(typeof value, 'string', `${path} must be a string`)
        break
      case 'integer':
        assert.ok(Number.isInteger(value), `${path} must be an integer`)
        break
      case 'number':
        assert.ok(typeof value === 'number' && Number.isFinite(value) && !Object.is(value, -0), `${path} must be a finite number (not -0)`)
        break
      case 'boolean':
        assert.equal(typeof value, 'boolean', `${path} must be a boolean`)
        break
      case 'null':
        assert.equal(value, null, `${path} must be null`)
        break
      default:
        assert.fail(`${path} has unknown type ${schema.type}`)
    }
  }
  if (schema.type === 'object') {
    if (schema.required) {
      for (const key of schema.required) {
        assert.ok(Object.hasOwn(value, key) && value[key] !== undefined, `${path}.${key} is required`)
      }
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        assert.ok(schema.properties && key in schema.properties, `${path}.${key} is not declared (additionalProperties: false)`)
      }
    }
    if (schema.properties) {
      for (const [key, child] of Object.entries(schema.properties)) {
        if (Object.hasOwn(value, key) && value[key] !== undefined) validateValue(child, value[key], `${path}.${key}`)
      }
    }
  }
  if (schema.type === 'array' && schema.items) {
    value.forEach((item, index) => validateValue(schema.items, item, `${path}[${index}]`))
  }
}

// ---------------------------------------------------------------------------
// Fixtures
//
// 2024 and 2025 are both internally consistent and link on cash:
//   2024 ending cash 100 = 2025 beginning cash 100.
// 2025 retained earnings rollforward:
//   200 + 240 - 40 - 0 = 400 = 2025 equity.retainedEarnings.
// ---------------------------------------------------------------------------

export function period2024() {
  return {
    label: '2024',
    balanceSheet: {
      assets: { cash: 100, current: 260, nonCurrent: 540, total: 800 },
      liabilities: { current: 140, nonCurrent: 260, total: 400 },
      equity: { shareCapital: 200, retainedEarnings: 200, other: 0, total: 400 },
    },
    incomeStatement: {
      revenue: 1000,
      cost: 600,
      operatingExpenses: 150,
      operatingProfit: 250,
      nonOperatingNet: 10,
      profitBeforeTax: 260,
      incomeTax: 60,
      netProfit: 200,
    },
    cashFlow: {
      operating: 180,
      investing: -100,
      financing: 20,
      netIncrease: 100,
      beginningCash: 0,
      endingCash: 100,
    },
  }
}

export function period2025() {
  return {
    label: '2025',
    balanceSheet: {
      assets: { cash: 140, current: 300, nonCurrent: 760, total: 1060 },
      liabilities: { current: 160, nonCurrent: 300, total: 460 },
      equity: { shareCapital: 200, retainedEarnings: 400, other: 0, total: 600 },
    },
    incomeStatement: {
      revenue: 1200,
      cost: 700,
      operatingExpenses: 160,
      operatingProfit: 340,
      nonOperatingNet: -10,
      profitBeforeTax: 330,
      incomeTax: 90,
      netProfit: 240,
    },
    cashFlow: {
      operating: 150,
      investing: -80,
      financing: -30,
      netIncrease: 40,
      beginningCash: 100,
      endingCash: 140,
    },
  }
}

export function rollforward2025() {
  return {
    beginningRetainedEarnings: 200,
    netProfit: 240,
    dividends: 40,
    otherAppropriations: 0,
    endingRetainedEarnings: 400,
  }
}

export function singleStatements() {
  return {
    entity: '示例制造有限公司',
    currency: 'CNY',
    periods: [period2025()],
  }
}

export function singleStatementsWithRollforward() {
  return {
    ...singleStatements(),
    equityRollforward: rollforward2025(),
  }
}

export function twoPeriodStatements({ withRollforward = false } = {}) {
  const statements = {
    entity: '示例制造有限公司',
    currency: 'CNY',
    periods: [period2024(), period2025()],
  }
  if (withRollforward) statements.equityRollforward = rollforward2025()
  return statements
}
