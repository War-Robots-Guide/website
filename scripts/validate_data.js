import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { validatePilotTiers } from '../src/utils/pilotTiers.js';
import { findWeaponDps, indexWeaponDps, splitWeaponFamily } from '../src/utils/weaponDpsLookup.js';
import { fileURLToPath } from 'node:url';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(rootDir, 'src', 'data');
const errors = [];

// Track items for cross-file verification
const definedRobots = new Set();
const definedTitans = new Set();

const referencedRobots = [];
const referencedTitans = [];
const referencedWeapons = [];

function readJson(filename) {
  const filepath = join(dataDir, filename);
  if (!existsSync(filepath)) {
    addError('file_system', `Required data file not found: ${filename}. Please run parse_data.py first.`);
    return null;
  }
  try {
    return JSON.parse(readFileSync(filepath, 'utf8'));
  } catch (e) {
    addError(filename, `Failed to parse JSON content: ${e.message}`);
    return null;
  }
}

function addError(path, message) {
  errors.push(`${path}: ${message}`);
}

function expectArray(value, path) {
  if (!Array.isArray(value)) {
    addError(path, 'expected an array');
    return [];
  }
  return value;
}

function expectObject(value, path) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    addError(path, 'expected an object');
    return {};
  }
  return value;
}

function expectString(value, path) {
  if (typeof value !== 'string') {
    addError(path, 'expected a string');
  }
}

function expectNonEmptyString(value, path) {
  if (typeof value !== 'string') {
    addError(path, 'expected a string');
  } else if (value.trim() === '') {
    addError(path, 'expected a non-empty string');
  }
}

// Accept strings that are explicitly "N/A" or hyphen, or actual numbers
function expectDpsValue(value, path) {
  if (typeof value === 'string') {
    if (!['N/A', '-', ''].includes(value.trim())) {
      addError(path, `expected numeric value or 'N/A'/'-', got '${value}'`);
    }
  } else if (typeof value !== 'number' || Number.isNaN(value)) {
    addError(path, 'expected a number');
  }
}

function expectNumberInRange(value, path, min, max) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    addError(path, 'expected a number');
  } else if (value < min || value > max) {
    addError(path, `expected a number between ${min} and ${max}, got ${value}`);
  }
}

function validateTiers(data) {
  if (!data) return;
  if (data.disclaimers) {
    expectArray(data.disclaimers, 'tiers.disclaimers').forEach((disclaimer, index) => {
      expectString(disclaimer, `tiers.disclaimers[${index}]`);
    });
  }
  for (const [category, tiers] of Object.entries(expectObject(data, 'tiers'))) {
    if (category === 'disclaimers') continue;
    for (const [tier, tierInfo] of Object.entries(expectObject(tiers, `tiers.${category}`))) {
      const tierPath = `tiers.${category}.${tier}`;
      expectNonEmptyString(tierInfo.casual_name, `${tierPath}.casual_name`);
      expectArray(tierInfo.items, `${tierPath}.items`).forEach((item, index) => {
        expectNonEmptyString(item.name, `${tierPath}.items[${index}].name`);
        expectString(item.description, `${tierPath}.items[${index}].description`);

        // Record for cross-file consistency checks
        if (category === 'Robots') {
          referencedRobots.push({ name: item.name, path: `${tierPath}.items[${index}].name` });
        } else if (category === 'Titans') {
          referencedTitans.push({ name: item.name, path: `${tierPath}.items[${index}].name` });
        } else if (['Robot Weapons', 'Titan Weapons'].includes(category) && typeof item.name === 'string') {
          referencedWeapons.push({ name: item.name, category, path: `${tierPath}.items[${index}].name` });
        }
      });
    }
  }
}

function validateRobotGuide(data) {
  if (!data) return;
  const guide = expectObject(data, 'robot_guide');

  expectArray(guide.changelog, 'robot_guide.changelog').forEach((log, index) => {
    expectNonEmptyString(log.date, `robot_guide.changelog[${index}].date`);
    expectNonEmptyString(log.text, `robot_guide.changelog[${index}].text`);
  });

  expectArray(guide.builds, 'robot_guide.builds').forEach((build, index) => {
    for (const key of ['build_name', 'robot', 'best_weapons']) {
      expectNonEmptyString(build[key], `robot_guide.builds[${index}].${key}`);
    }
    expectString(build.explanation, `robot_guide.builds[${index}].explanation`);
  });

  expectArray(guide.robots, 'robot_guide.robots').forEach((robot, index) => {
    const path = `robot_guide.robots[${index}]`;
    expectNonEmptyString(robot.name, `${path}.name`);
    expectString(robot.comments, `${path}.comments`);
    expectNonEmptyString(robot.sheet, `${path}.sheet`);
    expectNumberInRange(robot.value_rating, `${path}.value_rating`, 0, 50);
    validateScores(robot.scores, `${path}.scores`, 'robot');
    expectArray(robot.roles, `${path}.roles`).forEach((role, roleIndex) => {
      expectNonEmptyString(role.role, `${path}.roles[${roleIndex}].role`);
      if (!['main', 'primary', 'secondary', 'none'].includes(role.type)) {
        addError(`${path}.roles[${roleIndex}].type`, 'expected main, primary, secondary, or none');
      }
      expectString(role.footnote, `${path}.roles[${roleIndex}].footnote`);
    });

    const mainRoles = (robot.roles || []).filter(r => r.type === 'main');
    if (mainRoles.length > 1) {
      addError(`${path}.roles`, `expected at most one main role, found ${mainRoles.length}`);
    }

    // Track uniqueness (Warning only)
    const normName = robot.name.toLowerCase().trim();
    if (definedRobots.has(normName)) {
      console.warn(`[Data Warning] Duplicate robot name defined: '${robot.name}' at ${path}`);
    } else {
      definedRobots.add(normName);
    }
  });

  expectArray(guide.titans, 'robot_guide.titans').forEach((titan, index) => {
    const path = `robot_guide.titans[${index}]`;
    expectNonEmptyString(titan.name, `${path}.name`);
    expectString(titan.comments, `${path}.comments`);
    expectNumberInRange(titan.value_rating, `${path}.value_rating`, 0, 50);
    validateScores(titan.scores, `${path}.scores`, 'titan');
    if (titan.roles) {
      expectArray(titan.roles, `${path}.roles`).forEach((role, roleIndex) => {
        expectNonEmptyString(role.role, `${path}.roles[${roleIndex}].role`);
        if (!['main', 'primary', 'secondary', 'none'].includes(role.type)) {
          addError(`${path}.roles[${roleIndex}].type`, 'expected main, primary, secondary, or none');
        }
        expectString(role.footnote, `${path}.roles[${roleIndex}].footnote`);
      });

      const mainRoles = titan.roles.filter(r => r.type === 'main');
      if (mainRoles.length > 1) {
        addError(`${path}.roles`, `expected at most one main role, found ${mainRoles.length}`);
      }
    }

    // Track uniqueness (Warning only)
    const normName = titan.name.toLowerCase().trim();
    if (definedTitans.has(normName)) {
      console.warn(`[Data Warning] Duplicate titan name defined: '${titan.name}' at ${path}`);
    } else {
      definedTitans.add(normName);
    }
  });
}

function validateScores(scores, path) {
  const scoreObj = expectObject(scores, path);
  for (const key of ['longevity', 'lethality', 'mobility', 'utility', 'accessibility']) {
    expectNumberInRange(scoreObj[key], `${path}.${key}`, 0, 10);
  }
  expectNumberInRange(scoreObj['overall'], `${path}.overall`, 0, 50);
}

function validateWeapons(data) {
  const definedWeapons = new Set();
  const validWeapons = {};
  if (!data) return validWeapons;
  for (const [weaponClass, weapons] of Object.entries(expectObject(data, 'weapons_dps'))) {
    validWeapons[weaponClass] = [];
    expectArray(weapons, `weapons_dps.${weaponClass}`).forEach((entry, index) => {
      const path = `weapons_dps.${weaponClass}[${index}]`;
      const weapon = expectObject(entry, path);
      expectNonEmptyString(weapon.name, `${path}.name`);
      expectNonEmptyString(weapon.range, `${path}.range`);
      expectString(weapon.notes, `${path}.notes`);
      expectDpsValue(weapon.burst_dps, `${path}.burst_dps`);
      expectDpsValue(weapon.cycle_dps, `${path}.cycle_dps`);

      // Track uniqueness (Warning only if notes also match, otherwise it is a variant)
      if (typeof weapon.name !== 'string' || typeof weapon.notes !== 'string') return;
      validWeapons[weaponClass].push(weapon);
      const normName = weapon.name.toLowerCase().trim();
      const uniqueKey = `${normName}::${weapon.notes.toLowerCase().trim()}`;
      if (definedWeapons.has(uniqueKey)) {
        console.warn(`[Data Warning] Duplicate weapon definition: '${weapon.name}' at ${path}`);
      } else {
        definedWeapons.add(uniqueKey);
      }
    });
  }
  return validWeapons;
}

function validateSpecializations(data) {
  if (!data) return;
  expectString(data.intro, 'specializations.intro');
  expectArray(data.sections, 'specializations.sections').forEach((section, index) => {
    const path = `specializations.sections[${index}]`;
    expectNonEmptyString(section.title, `${path}.title`);
    expectNonEmptyString(section.description, `${path}.description`);
    expectArray(section.slots, `${path}.slots`).forEach((slot, slotIndex) => {
      expectNonEmptyString(slot.name, `${path}.slots[${slotIndex}].name`);
      expectNonEmptyString(slot.content, `${path}.slots[${slotIndex}].content`);
    });
  });
}

function validatePilots(data) {
  if (!data) return;
  expectString(data.intro, 'pilots.intro');
  for (const section of ['robots', 'titans']) {
    const sectionData = expectObject(data[section], `pilots.${section}`);
    for (const category of ['Must Use', 'Usually Use', 'Sometimes Use', "Don't Use"]) {
      expectArray(sectionData[category], `pilots.${section}.${category}`).forEach((skill, index) => {
        expectNonEmptyString(skill.name, `pilots.${section}.${category}[${index}].name`);
        expectNonEmptyString(skill.description, `pilots.${section}.${category}[${index}].description`);
      });
    }
  }
}

function validateEquipmentHistory(state, version, tiers) {
  if (!state || !version || !tiers) return;
  if (!/^\d+\.\d+(?:\.\d+)?$/.test(version.version) || state.version !== version.version) {
    addError('equipment_newness.version', 'must match the DPS workbook game_version');
  }
  const history = expectObject(state.first_seen, 'equipment_newness.first_seen');
  for (const [category, names] of Object.entries(history)) {
    for (const [name, introduced] of Object.entries(expectObject(names, `equipment_newness.first_seen.${category}`))) {
      if (introduced !== null && !/^\d+\.\d+(?:\.\d+)?$/.test(introduced)) {
        addError(`equipment_newness.first_seen.${category}.${name}`, 'expected a version or baseline null');
      }
    }
  }
  const normalize = name => name.replace(/⬆|⬇|👁|👥|‼|\uFE0F|\*/gu, '').trim();
  for (const [category, names] of Object.entries(expectObject(state.new_by_category, 'equipment_newness.new_by_category'))) {
    const catalog = new Set(Object.values(tiers[category] || {}).flatMap(rank => rank.items.flatMap(item => item.name.split(/[,/.]/).map(normalize))));
    expectArray(names, `equipment_newness.new_by_category.${category}`).forEach(name => {
      if (!catalog.has(name)) addError(`equipment_newness.new_by_category.${category}`, `unlisted item: ${name}`);
    });
  }
}

// Helper to strip tier list emoji tags and trailing asterisks
function cleanUnitName(name) {
  if (!name) return '';
  return name
    .replace(/^\[?(?:👥|‼️|⬆️?|⬇️?|👁️?)\]?\s*/u, '')
    .replace(/\*+$/, '')
    .trim()
    .toLowerCase();
}

// --------------------------------------------------
// CROSS-FILE DATA INTEGRITY VERIFICATION
// --------------------------------------------------
function runCrossFileChecks(weaponDpsIndex) {
  let warningCount = 0;

  // 1. Verify robots referenced in tiers exist in robot_guide
  for (const robot of referencedRobots) {
    const clean = cleanUnitName(robot.name);
    if (!definedRobots.has(clean)) {
      console.warn(`[Data Integrity Warning] ${robot.path}: Robot '${robot.name}' referenced in tiers is missing from robot_guide.json`);
      warningCount++;
    }
  }

  // 2. Verify titans referenced in tiers exist in robot_guide
  for (const titan of referencedTitans) {
    const clean = cleanUnitName(titan.name);
    if (!definedTitans.has(clean)) {
      console.warn(`[Data Integrity Warning] ${titan.path}: Titan '${titan.name}' referenced in tiers is missing from robot_guide.json`);
      warningCount++;
    }
  }

  // 3. Verify weapons referenced in tiers exist in weapons_dps
  for (const { name, category, path } of referencedWeapons) {
    for (const part of splitWeaponFamily(name)) {
      // Broad names in the source describe a family, with no individual DPS record.
      const normalized = cleanUnitName(part);
      if (/\b(?:family|weapons|series)\b/.test(normalized) || normalized === 'gas') continue;
      if (!findWeaponDps(weaponDpsIndex, part, category)) {
        console.warn(`[Data Integrity Warning] ${path}: Weapon '${part}' referenced in tiers has no matching DPS record in ${category}`);
        warningCount++;
      }
    }
  }

  if (warningCount > 0) {
    console.log(`Data validation finished with ${warningCount} integrity warnings.`);
  }
}

// Run validations
const tiers = readJson('tiers.json');
const robotGuide = readJson('robot_guide.json');
const weapons = readJson('weapons_dps.json');
const specializations = readJson('specializations.json');
const pilots = readJson('pilots.json');

for (const error of validatePilotTiers(readJson('pilot_tiers.json'))) addError('pilot_tiers', error);

validateTiers(tiers);
validateRobotGuide(robotGuide);
const validWeapons = validateWeapons(weapons);
validateSpecializations(specializations);
validatePilots(pilots);
validateEquipmentHistory(readJson('equipment_newness.json'), readJson('game_version.json'), tiers);

// Run cross-file verification warning checks
runCrossFileChecks(indexWeaponDps(validWeapons));

if (errors.length > 0) {
  console.error('Data validation failed with critical schema errors:');
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

console.log('Data validation passed successfully.');

