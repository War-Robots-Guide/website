import { getEquipmentKey } from './equipmentNames.js';

const titanWeaponClasses = new Set(['Alpha Weapons', 'Beta Weapons']);

function getWeaponIdentity(name) {
  const cleanName = name.trim().replace(/\*+$/, '').trim();
  const condition = cleanName.match(/\s*\(([^()]*)\)$/u);
  return {
    nameKey: getEquipmentKey(condition ? cleanName.slice(0, condition.index) : cleanName),
    condition: condition ? condition[1].trim().toLowerCase() : '',
  };
}

export function splitWeaponFamily(name) {
  // A condition can contain punctuation that belongs to the weapon name.
  return name.split(/[,/.](?![^()]*\))/u).map(part => part.trim()).filter(Boolean);
}

export function indexWeaponDps(data) {
  return Object.entries(data ?? {}).flatMap(([weaponClass, weapons]) => {
    const category = titanWeaponClasses.has(weaponClass) ? 'Titan Weapons' : 'Robot Weapons';
    return weapons.map(weapon => ({ weapon, category, ...getWeaponIdentity(weapon.name) }));
  });
}

export function findWeaponDps(index, name, category) {
  const { nameKey, condition } = getWeaponIdentity(name);
  if (!nameKey) return null;

  let firstMatch = null;
  for (const row of index) {
    if (row.nameKey !== nameKey || (category !== 'Weapons' && row.category !== category)) continue;
    if (row.condition === condition) return row.weapon;
    firstMatch ??= row.weapon;
  }

  return condition ? null : firstMatch;
}
