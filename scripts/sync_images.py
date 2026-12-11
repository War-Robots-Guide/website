import os
import sys
import json
import shutil
import re
import tempfile
from pathlib import Path

script_dir = os.path.dirname(os.path.abspath(__file__))
workspace_dir = os.path.dirname(script_dir)
sample_images_dir = os.path.join(workspace_dir, "sample images")
public_images_dir = os.path.join(workspace_dir, "public", "images")
manifest_path = os.path.join(workspace_dir, "src", "data", "image_manifest.json")
robot_guide_path = os.path.join(workspace_dir, "src", "data", "robot_guide.json")
weapons_dps_path = os.path.join(workspace_dir, "src", "data", "weapons_dps.json")
tiers_path = os.path.join(workspace_dir, "src", "data", "tiers.json")

def clean_key(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())

MAX_ITEM_SIZE = (900, 900)
MAX_THUMB_SIZE = (240, 240)


def is_hq_folder(name):
    lower = name.lower()
    return "higher quality" in lower or "high quality" in lower


def copy_image(source, destination, crop=False):
    if crop:
        try:
            from PIL import Image
            with Image.open(source) as image:
                bbox = image.getbbox()
                if bbox:
                    width, height = image.size
                    left, top, right, bottom = bbox
                    image.crop((max(0, left - 4), max(0, top - 4),
                                min(width, right + 4), min(height, bottom + 4))).save(
                                    destination, optimize=True)
                    return
        except (OSError, ValueError):
            # Preserve the original if Pillow can't decode this image format.
            pass
    shutil.copy2(source, destination)


def export_item_webp(source, item_dest, thumb_dest):
    """Crop, downscale, and save item artwork as WebP alongside a 240px thumbnail."""
    try:
        from PIL import Image
        with Image.open(source) as raw:
            image = raw.convert("RGBA") if raw.mode in ("P", "LA") or "transparency" in raw.info else raw.copy()
            bbox = image.getbbox()
            if bbox:
                width, height = image.size
                left, top, right, bottom = bbox
                image = image.crop((max(0, left - 4), max(0, top - 4),
                                    min(width, right + 4), min(height, bottom + 4)))

            hi = image.copy()
            hi.thumbnail(MAX_ITEM_SIZE, Image.Resampling.LANCZOS)
            hi_dest = Path(item_dest).with_suffix(".webp")
            hi.save(hi_dest, format="WEBP", quality=85, method=4)

            thumb = image.copy()
            thumb.thumbnail(MAX_THUMB_SIZE, Image.Resampling.LANCZOS)
            th_dest = Path(thumb_dest).with_suffix(".webp")
            thumb.save(th_dest, format="WEBP", quality=80, method=4)
            return hi_dest.name
    except (OSError, ValueError):
        copy_image(source, item_dest, crop=False)
        return Path(item_dest).name


def rebuild_image_directories(source_dir, output_dir):
    """Prepare the complete output before replacing the managed directories."""
    source = Path(source_dir)
    output = Path(output_dir)
    output.mkdir(parents=True, exist_ok=True)
    hq_lookup = {}
    count = 0
    managed_dirs = ("items", "thumbs", "icons")
    with tempfile.TemporaryDirectory(prefix=".image-build-", dir=output) as temporary:
        stage = Path(temporary)
        for name in managed_dirs:
            (stage / name).mkdir()
            destination = output / name
            if destination.is_symlink() or (destination.exists() and not destination.is_dir()):
                raise ValueError(f"Invalid generated image directory: {destination}")

        # PNGs may be uploaded at the Drive root or in arbitrary subfolders.
        # Only the Icons tree is treated as UI icons; all other artwork is gear.
        for path in sorted(source.rglob("*")):
            if not path.is_file() or path.suffix.lower() not in (".png", ".webp", ".jpg", ".jpeg"):
                continue
            parts = path.relative_to(source).parts[:-1]
            if any(is_hq_folder(part) or part.lower() == "pilot skill icons" for part in parts):
                continue
            is_icon = any(part.lower() == "icons" for part in parts)
            if is_icon:
                copy_image(path, stage / "icons" / path.name, crop=False)
            else:
                export_item_webp(path, stage / "items" / path.name, stage / "thumbs" / path.name)
            count += 1

        # Higher quality renders override the standard image of the same name.
        hq_folders = sorted(path for path in source.iterdir()
                            if path.is_dir() and is_hq_folder(path.name))
        for hq_folder in hq_folders:
            for path in sorted(hq_folder.rglob("*")):
                if not path.is_file() or path.suffix.lower() not in (".png", ".webp", ".jpg", ".jpeg"):
                    continue
                # Remove any stale non-webp file of the same stem from standard pass
                for old_match in (stage / "items").glob(f"{path.stem}.*"):
                    if old_match.name != path.name:
                        old_match.unlink(missing_ok=True)
                out_name = export_item_webp(path, stage / "items" / path.name, stage / "thumbs" / path.name)
                count += 1
                stem = path.stem.lower()
                hq_lookup[out_name.lower()] = out_name
                hq_lookup[path.name.lower()] = out_name
                hq_lookup[stem] = out_name
                hq_lookup[clean_key(stem)] = out_name

        # Roll back directory replacements if any one fails.
        replaced = []
        backed_up = []
        try:
            for name in managed_dirs:
                destination = output / name
                if destination.exists():
                    os.replace(destination, stage / (name + ".old"))
                    backed_up.append(name)
                os.replace(stage / name, destination)
                replaced.append(name)
        except Exception:
            for name in reversed(replaced):
                shutil.rmtree(output / name)
            for name in reversed(backed_up):
                os.replace(stage / (name + ".old"), output / name)
            raise
    return hq_lookup, count


def sync_images():
    if not os.path.isdir(sample_images_dir):
        print("No sample images directory; keeping existing generated images.")
        return True
    # Keep the checked-in fallback icons current when Drive supplies new artwork.
    skill_icons = Path(sample_images_dir) / "Pilot Skill Icons"
    if skill_icons.is_dir():
        destination = Path(workspace_dir) / "public" / "pilot-skills"
        destination.mkdir(parents=True, exist_ok=True)
        for icon in skill_icons.iterdir():
            if icon.is_file() and icon.suffix.lower() in (".png", ".webp", ".jpg", ".jpeg"):
                copy_image(icon, destination / icon.name)
    hq_lookup, copied_count = rebuild_image_directories(sample_images_dir, public_images_dir)
    items_dest = os.path.join(public_images_dir, "items")
    icons_dest = os.path.join(public_images_dir, "icons")
    print(f"Rebuilt {copied_count} images in public/images/; stale images removed.")

    # Build index of available items
    item_files = sorted(os.listdir(items_dest)) if os.path.exists(items_dest) else []
    icon_files = sorted(os.listdir(icons_dest)) if os.path.exists(icons_dest) else []
    
    file_lookup = {f.lower(): f for f in item_files}
    stem_lookup = {os.path.splitext(f)[0].lower(): f for f in item_files}

    manifest = {
        "items": {},
        "weapons": {},
        "pilots": {},
        "drones": {},
        "modules": {},
        "icons": {},
        "all_files": {},
        "new_tier_items": []
    }

    for f in icon_files:
        stem = os.path.splitext(f)[0]
        manifest["icons"][clean_key(stem)] = f"/images/icons/{f}"

    # Explicit role icon aliases to match spreadsheet role names
    role_icon_aliases = {
        "midrange": "midranger",
        "tankbuster": "tankbuster",
        "tank-buster": "tankbuster",
        "beaconrunner": "beaconrunner",
    }
    for alias, target in role_icon_aliases.items():
        target_key = clean_key(target)
        if target_key in manifest["icons"]:
            manifest["icons"][clean_key(alias)] = manifest["icons"][target_key]

    # Load data for intelligent matching
    robot_guide = {}
    if os.path.exists(robot_guide_path):
        with open(robot_guide_path, 'r', encoding='utf-8') as f:
            robot_guide = json.load(f)

    weapons_dps = {}
    if os.path.exists(weapons_dps_path):
        with open(weapons_dps_path, 'r', encoding='utf-8') as f:
            weapons_dps = json.load(f)

    # 1. Match Robots and Titans
    # CRITICAL: Non-Ultimate robots must NEVER match Ultimate images (e.g. Bulgasari -> Ultimate Bulgasari)!
    all_units = robot_guide.get('robots', []) + robot_guide.get('titans', [])
    for u in all_units:
        name = u.get('name', '')
        if not name:
            continue
        clean_name = re.sub(r'[\u2b06\u2b07\ud83d\udc41\ufe0f\*]', '', name).strip()
        is_ue = clean_name.lower().startswith('ue ') or clean_name.lower().startswith('ultimate ')

        if is_ue:
            ue_base = clean_name[3:].strip() if clean_name.lower().startswith('ue ') else clean_name[9:].strip()
            candidates = [
                f"ultimate {ue_base}.png".lower(),
                f"ue {ue_base}.png".lower(),
                f"{clean_name}.png".lower()
            ]
            if clean_name.lower() == 'ue sword unit':
                candidates.extend(['ultimate sword.png', 'ultimate sword unit.png'])
        else:
            # Non-Ultimate: ONLY match standard robot image! Never match "ultimate <name>.png"
            candidates = [
                f"{clean_name}.png".lower(),
                f"{clean_name.replace(' ', '')}.png".lower(),
            ]
            if clean_name.lower() == 'omen vulcan':
                candidates.append('vulcan.png')
            if clean_name.lower() == 'sword unit':
                candidates.append('sword unit.png')

        matched_file = None
        # 1. Check Higher Quality renders first
        for c in candidates:
            if c in hq_lookup:
                matched_file = hq_lookup[c]
                break
            stem_c = os.path.splitext(c)[0]
            if stem_c in hq_lookup:
                matched_file = hq_lookup[stem_c]
                break
            if clean_key(stem_c) in hq_lookup:
                matched_file = hq_lookup[clean_key(stem_c)]
                break

        # 2. Fall back to standard ALL ITEMS renders
        if not matched_file:
            for c in candidates:
                stem_c = os.path.splitext(c)[0]
                if c in file_lookup:
                    matched_file = file_lookup[c]
                    break
                if stem_c in stem_lookup:
                    matched_file = stem_lookup[stem_c]
                    break

        if matched_file:
            path = f"/images/items/{matched_file}"
            manifest["items"][clean_key(name)] = path
            manifest["items"][clean_key(clean_name)] = path

    # Include units that only occur in the tier lists (e.g. legacy T1/T2 robots).
    if os.path.exists(tiers_path):
        with open(tiers_path, encoding="utf8") as source:
            tier_data = json.load(source)
        for category in ("Robots", "Titans", "Motherships", "Mothership Turrets"):
            for tier in tier_data.get(category, {}).values():
                for item in tier.get("items", []):
                    key = clean_key(item["name"])
                    for filename in item_files:
                        if clean_key(os.path.splitext(filename)[0]) == key:
                            manifest["items"][key] = f"/images/items/{filename}"
                            break

    # 2. Index all weapon and item files directly from disk into manifest
    for f in item_files:
        stem = os.path.splitext(f)[0]
        fpath = f"/images/items/{f}"
        lower_f = f.lower()

        if lower_f.startswith("drone "):
            drone_name = stem[6:].strip()
            manifest["drones"][clean_key(drone_name)] = fpath
        elif lower_f.startswith("module_passive "):
            mod_name = stem[15:].strip()
            manifest["modules"][clean_key(mod_name)] = fpath
        elif lower_f.startswith("module_active "):
            mod_name = stem[14:].strip()
            manifest["modules"][clean_key(mod_name)] = fpath
        elif lower_f.startswith("pilot_legend_"):
            p_name = stem[13:].replace("_mini", "").replace("_", " ").strip()
            manifest["pilots"][clean_key(p_name)] = fpath
        elif lower_f.startswith("pilot_titan_"):
            p_name = stem[12:].replace("_mini", "").replace("_", " ").strip()
            manifest["pilots"][clean_key(p_name)] = fpath
        else:
            # Standalone weapon / gear / ship file
            clean_stem = clean_key(stem)
            manifest["all_files"][clean_stem] = fpath
            manifest["weapons"][clean_stem] = fpath

            # Also index with UE alias if starts with Ultimate
            if lower_f.startswith("ultimate "):
                base_stem = clean_key(stem[9:])
                manifest["weapons"][f"ue{base_stem}"] = fpath
                manifest["weapons"][f"ultimate{base_stem}"] = fpath

            # If weapon ends with H/M/L/A/B suffix (e.g. HarmattanH, LumenM, ArmL, BarqA)
            m = re.match(r'^(.+?)([hmlab])$', clean_stem, re.IGNORECASE)
            if m:
                base_w, sfx = m.groups()
                manifest["weapons"][f"{base_w}_{sfx.lower()}"] = fpath
                manifest["weapons"][base_w] = fpath

    # Special weapon name mappings (resolved against synced .webp/.png files)
    special_weapons = {
        "iaraghil": "iaraghl",
        "iaraghl": "iaraghl",
        "iaraghim": "iaraghim",
        "iaraghih": "iaraghih",
        "lumenl": "lumenl",
        "lumenm": "lumenm",
        "lumenh": "lumenh",
        "harmattanl": "harmattanl",
        "harmattanm": "harmattanm",
        "harmattanh": "harmattanh",
        "arml": "arml",
        "armm": "armm",
        "barqa": "barqa",
        "barqb": "barqb",
        "farenheit": "fahrenheit",
        "fahrenheit": "fahrenheit",
    }
    for k, target_stem in special_weapons.items():
        if target_stem in stem_lookup:
            manifest["weapons"][k] = f"/images/items/{stem_lookup[target_stem]}"

    # Special module aliases
    module_aliases = {
        "accelerator": "robot accelerator",
        "robot accelerator": "robot accelerator",
        "overdrive": "overdrive unit",
        "overdrive unit": "overdrive unit",
        "titan overdrive": "titan overdrive unit",
        "titan overdrive unit": "titan overdrive unit",
        "last stand": "last stand",
        "titan last stand": "titan last stand",
        "repair amplifier": "repair amplifier",
        "titan repair amplifier": "titan repair amplifier",
        "nuclear amplifier": "nuclear amplifier",
        "titan nuclear amplifier": "titan nuclear amplifier",
        "immune amplifier": "immune amplifier",
        "titan immune amplifier": "titan immune amplifier",
        "anticontrol": "anticontrol",
        "titan anticontrol": "titan anticontrol",
        "heavy armor kit": "heavy armor kit",
        "quantum sensor": "quantum sensor",
        "cannibal reactor": "cannibal reactor",
        "phase shift": "phase shift",
        "repair unit": "repair unit",
        "advanced repair unit": "advanced repair unit",
        "unstable conduit": "unstable conduit",
        "lock down ammo": "lock down ammo",
        "death mark": "death mark",
        "shieldbreaker": "shieldbreaker",
        "quantum radar": "quantum radar",
        "fortifier": "fortifier",
        "integrated power unit": "integrated power unit",
        "titan slayer": "titan slayer",
        "rangefinder": "rangefinder",
        "beacon operator": "beacon operator",
        "cloaking unit": "cloaking unit",
        "self fix unit": "self fix unit",
        "titan self fix unit": "titan self fix unit",
        "onslaught unit": "onslaught unit",
        "damage controller": "damage controller",
    }
    for alias, target in module_aliases.items():
        target_k = clean_key(target)
        if target_k in manifest["all_files"]:
            manifest["modules"][target_k] = manifest["all_files"][target_k]
        if target_k in manifest["modules"]:
            manifest["modules"][clean_key(alias)] = manifest["modules"][target_k]

    # Special pilot aliases
    pilot_aliases = {
        "ash skarsgard": "ashskarsgard",
        "a5h-5k4r": "ashskarsgard",
        "olga minina": "olgaminina",
        "olga minima": "olgaminina",
        "sati cat": "satifelidae",
        "monique lenormand": "moniquelenormands",
        "lenormond": "moniquelenormands",
        "kyle rogers": "kylerogers",
    }
    for alias, target in pilot_aliases.items():
        if target in manifest["pilots"]:
            manifest["pilots"][clean_key(alias)] = manifest["pilots"][target]

    # Badges are content metadata, independent of artwork or per-category dates.
    state_path = Path(manifest_path).with_name('equipment_newness.json')
    by_category = {}
    if state_path.exists():
        by_category = json.loads(state_path.read_text(encoding='utf-8'))['new_by_category']
    manifest['new_tier_items_by_category'] = by_category
    manifest['new_tier_items'] = sorted({name for names in by_category.values() for name in names})
    print(f"Identified newest tier list items: {manifest['new_tier_items']}")

    # Save manifest
    with open(manifest_path, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=2)

    print(f"Generated {manifest_path} with {len(manifest['items'])} robots, {len(manifest['weapons'])} weapons, {len(manifest['pilots'])} pilots, {len(manifest['drones'])} drones, {len(manifest['modules'])} modules.")
    return True

if __name__ == "__main__":
    sync_images()
