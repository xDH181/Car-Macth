"""
Automated sprite extraction & transparent background pipeline for CarMatch-Demo.

Reads:
  - Assets/Cars/CarAssets.png       (6 colors x 4 views = 24 sprites)
  - Assets/Blocker/blockers.png     (wall, blind-box, 4 single tunnels, 6 keys, 6 long tunnels + 3 modular parts each)

Writes:
  - public/assets/sprites/cars/{color}-{view}.png
  - public/assets/sprites/obstacles/{wall,blind-box,tunnel-down,tunnel-left,tunnel-right,tunnel-up}.png
  - public/assets/sprites/keys/key-{color}.png
  - public/assets/sprites/long-tunnels/long-{color}-{full,tail,body,door}.png
  - scratch/sprite-contact-sheet.png (checkerboard QA contact sheet)
"""

from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
CAR_SHEET = ROOT / "Assets" / "Cars" / "CarAssets.png"
BLOCKER_SHEET = ROOT / "Assets" / "Blocker" / "blockers.png"
OUT_DIR = ROOT / "public" / "assets" / "sprites"
SCRATCH_DIR = ROOT / "scratch"

COLORS = ["red", "yellow", "blue", "green", "purple", "orange"]
VIEWS = ["front-open", "front-closed", "left", "right"]


def remove_outer_white_bg(
    rgb_arr: np.ndarray,
    white_dist_hard: float = 28.0,
    white_dist_soft: float = 65.0,
    remove_cast_shadow: bool = True,
) -> np.ndarray:
    """
    Flood-fill from the image border to remove the white card background (and optionally
    soft gray cast shadows under the car/obstacles) without ever touching interior white
    regions such as car eyes or white roof plates.
    """
    h, w, _ = rgb_arr.shape
    f = rgb_arr.astype(np.float32)
    r, g, b = f[:, :, 0], f[:, :, 1], f[:, :, 2]

    # Distance from pure white (255, 255, 255)
    dist_white = np.sqrt((255.0 - r) ** 2 + (255.0 - g) ** 2 + (255.0 - b) ** 2)
    chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    luma = 0.299 * r + 0.587 * g + 0.114 * b

    # Background candidate: either near-white, or soft neutral light-gray cast shadow on card
    if remove_cast_shadow:
        is_bg_candidate = (dist_white < white_dist_hard) | ((chroma < 14.0) & (luma > 218.0))
    else:
        is_bg_candidate = dist_white < white_dist_hard

    visited = np.zeros((h, w), dtype=bool)
    q = deque()

    # Seed all 4 borders
    for x in range(w):
        for y in (0, h - 1):
            if is_bg_candidate[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg_candidate[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                if is_bg_candidate[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    alpha = np.where(visited, 0.0, 255.0).astype(np.float32)

    # Anti-aliased 2-pixel fringe cleanup on foreground pixels adjacent to removed background
    bg_dilated = visited.copy()
    for _ in range(2):
        padded = np.pad(bg_dilated, 1, mode="constant", constant_values=True)
        bg_dilated = (
            padded[:-2, 1:-1]
            | padded[2:, 1:-1]
            | padded[1:-1, :-2]
            | padded[1:-1, 2:]
            | bg_dilated
        )
    fringe = bg_dilated & (~visited)

    # For neutral bright fringe pixels, feather alpha smoothly and decontaminate white halo
    neutral_fringe = fringe & (chroma < 26.0) & (dist_white < white_dist_soft)
    t = np.clip((dist_white - white_dist_hard) / max(1.0, (white_dist_soft - white_dist_hard)), 0.0, 1.0)
    alpha = np.where(neutral_fringe, t * 255.0, alpha)

    # Also slightly soften colored anti-aliased edge pixels very close to white
    colored_fringe = fringe & (dist_white < 40.0) & (~neutral_fringe)
    t_col = np.clip(dist_white / 40.0, 0.25, 1.0)
    alpha = np.where(colored_fringe, t_col * 255.0, alpha)

    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[:, :, :3] = rgb_arr
    rgba[:, :, 3] = np.clip(alpha, 0, 255).astype(np.uint8)
    return rgba


def trim_and_pad_square(
    rgba: np.ndarray,
    size: int = 256,
    margin_ratio: float = 0.06,
    ignore_neutral_shadow_for_scale: bool = False,
) -> Image.Image:
    """Trim transparent edges and center-fit onto a square transparent canvas."""
    ys, xs = np.where(rgba[:, :, 3] > 18)
    if len(ys) == 0:
        return Image.new("RGBA", (size, size), (0, 0, 0, 0))

    if ignore_neutral_shadow_for_scale:
        # Remove faint neutral ground shadow below tires so front-open and front-closed
        # scale to the exact same pixel size with zero jitter when eyes open/close.
        f = rgba.astype(np.float32)
        r, g, b, a = f[:, :, 0], f[:, :, 1], f[:, :, 2], f[:, :, 3]
        chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
        luma = 0.299 * r + 0.587 * g + 0.114 * b
        # Colored car body + dark tires (< 130 luma) are real geometry; light neutral floor shadow (> 150 luma, chroma < 16) is floor shadow
        solid = (a > 120) & ((chroma >= 16.0) | (luma < 145.0))
        sy, sx = np.where(solid)
        if len(sy) > 0:
            y0, y1 = int(sy.min()), int(sy.max()) + 1
            x0, x1 = int(sx.min()), int(sx.max()) + 1
            # Keep a tiny 2px pad for anti-aliased edge
            y0 = max(0, y0 - 2)
            x0 = max(0, x0 - 2)
            y1 = min(rgba.shape[0], y1 + 2)
            x1 = min(rgba.shape[1], x1 + 2)
            # Clear leftover light-gray cast shadow outside solid mask at the very bottom
            cleaned = rgba.copy()
            shadow_mask = (a > 0) & (chroma < 16.0) & (luma > 155.0)
            # Only clean bottom 20% of patch so headlights/eyes/bumpers stay untouched
            cutoff_y = y0 + int((y1 - y0) * 0.86)
            shadow_mask[:cutoff_y, :] = False
            cleaned[shadow_mask, 3] = 0
            cropped = Image.fromarray(cleaned[y0:y1, x0:x1], mode="RGBA")
        else:
            y0, y1 = int(ys.min()), int(ys.max()) + 1
            x0, x1 = int(xs.min()), int(xs.max()) + 1
            cropped = Image.fromarray(rgba[y0:y1, x0:x1], mode="RGBA")
    else:
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        cropped = Image.fromarray(rgba[y0:y1, x0:x1], mode="RGBA")

    inner = int(size * (1.0 - 2 * margin_ratio))
    cw, ch = cropped.size
    scale = min(inner / cw, inner / ch)
    nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ox = (size - nw) // 2
    oy = (size - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def erase_digit_in_box(rgba: np.ndarray, y0: int, y1: int, x0: int, x1: int) -> np.ndarray:
    """
    Erase dark/colored static printed digits inside a light white/lavender roof plate
    by replacing non-plate pixels inside (y0:y1, x0:x1) with the local median plate color.
    """
    out = rgba.copy()
    patch = out[y0:y1, x0:x1].astype(np.float32)
    r, g, b, a = patch[:, :, 0], patch[:, :, 1], patch[:, :, 2], patch[:, :, 3]
    luma = 0.299 * r + 0.587 * g + 0.114 * b
    chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)

    # Clean roof plate pixels are bright and low-saturation
    plate_mask = (a > 200) & (luma > 212) & (chroma < 38)
    if plate_mask.sum() < 20:
        return out

    # Target pixels to erase: darker or more saturated strokes inside the box
    digit_mask = (a > 200) & (~plate_mask)
    if digit_mask.sum() == 0:
        return out

    # Dilate digit_mask by 2px so anti-aliased outlines of the digit vanish completely
    d = digit_mask.copy()
    for _ in range(2):
        p = np.pad(d, 1, mode="constant", constant_values=False)
        d = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:] | d
    # Keep dilation restricted to opaque pixels inside the roof plate neighborhood
    d = d & (a > 200)

    # Row-wise clean plate fill preserves vertical shading gradient across the curved roof!
    for ry in range(patch.shape[0]):
        row_plate = plate_mask[ry] & (~d[ry])
        if row_plate.sum() >= 6:
            fill_rgb = np.median(patch[ry, row_plate, :3], axis=0)
        else:
            fill_rgb = np.median(patch[plate_mask & (~d), :3], axis=0) if (plate_mask & (~d)).sum() > 0 else np.array([242.0, 240.0, 248.0])
        patch[ry, d[ry], :3] = fill_rgb

    out[y0:y1, x0:x1] = np.clip(patch, 0, 255).astype(np.uint8)
    return out


def extract_cars() -> dict:
    img = np.array(Image.open(CAR_SHEET).convert("RGB"))
    # Exact card interior boxes (strictly inside rounded card border)
    col_xs = [
        (182, 502),   # front-open
        (554, 880),   # front-closed
        (932, 1274),  # left
        (1326, 1668), # right
    ]
    row_ys = [
        (518, 770),   # red
        (813, 1065),  # yellow
        (1108, 1360), # blue
        (1403, 1655), # green
        (1698, 1950), # purple
        (1994, 2245), # orange
    ]
    out_cars = OUT_DIR / "cars"
    out_cars.mkdir(parents=True, exist_ok=True)
    saved = {}

    for r_idx, color in enumerate(COLORS):
        y0, y1 = row_ys[r_idx]
        for c_idx, view in enumerate(VIEWS):
            x0, x1 = col_xs[c_idx]
            patch = img[y0:y1, x0:x1]
            rgba = remove_outer_white_bg(patch, white_dist_hard=28.0, white_dist_soft=62.0, remove_cast_shadow=True)
            sprite = trim_and_pad_square(rgba, size=256, margin_ratio=0.06, ignore_neutral_shadow_for_scale=True)
            dest = out_cars / f"{color}-{view}.png"
            sprite.save(dest)
            saved[f"{color}-{view}"] = sprite

    return saved


def extract_blockers() -> dict:
    img = np.array(Image.open(BLOCKER_SHEET).convert("RGB"))
    out_obs = OUT_DIR / "obstacles"
    out_keys = OUT_DIR / "keys"
    out_long = OUT_DIR / "long-tunnels"
    for d in (out_obs, out_keys, out_long):
        d.mkdir(parents=True, exist_ok=True)

    saved = {}

    # 1. Row 1: Wall, Blind Box, Single Tunnels (down, left, right)
    row1_items = [
        ("wall", 82, 364, 558, 822),
        ("blind-box", 408, 691, 558, 822),
        ("tunnel-down", 736, 1016, 558, 826),
        ("tunnel-left", 1060, 1343, 558, 826),
        ("tunnel-right", 1388, 1670, 558, 826),
    ]
    for name, x0, x1, y0, y1 in row1_items:
        patch = img[y0:y1, x0:x1]
        rgba = remove_outer_white_bg(patch, white_dist_hard=26.0, white_dist_soft=58.0, remove_cast_shadow=True)

        # Clean static printed "4" off the single tunnel roof plates
        if name == "tunnel-down":
            # Roof white plate center in local patch coords
            rgba = erase_digit_in_box(rgba, 26, 98, 92, 188)
        elif name == "tunnel-left":
            rgba = erase_digit_in_box(rgba, 22, 102, 104, 214)
        elif name == "tunnel-right":
            rgba = erase_digit_in_box(rgba, 22, 102, 68, 180)

        sprite = trim_and_pad_square(rgba, size=256, margin_ratio=0.06)
        sprite.save(out_obs / f"{name}.png")
        saved[name] = sprite

    # Create tunnel-up by rotating tunnel-down 180° (clean matching purple tunnel art for up direction)
    tunnel_up = saved["tunnel-down"].rotate(180, resample=Image.Resampling.BICUBIC)
    tunnel_up.save(out_obs / "tunnel-up.png")
    saved["tunnel-up"] = tunnel_up

    # 2. Row 2: 6 Keys
    key_xs = [
        (80, 310),
        (351, 581),
        (623, 856),
        (895, 1127),
        (1167, 1399),
        (1439, 1672),
    ]
    for idx, color in enumerate(COLORS):
        x0, x1 = key_xs[idx]
        patch = img[1124:1336, x0:x1]
        rgba = remove_outer_white_bg(patch, white_dist_hard=26.0, white_dist_soft=56.0, remove_cast_shadow=True)
        sprite = trim_and_pad_square(rgba, size=192, margin_ratio=0.08)
        sprite.save(out_keys / f"key-{color}.png")
        saved[f"key-{color}"] = sprite

    # 3. Row 3: 6 Locked Long Tunnels (full + modular tail / body / door)
    long_xs = [
        (82, 308),
        (354, 580),
        (626, 852),
        (898, 1124),
        (1170, 1396),
        (1442, 1668),
    ]
    for idx, color in enumerate(COLORS):
        x0, x1 = long_xs[idx]
        patch = img[1598:2192, x0:x1]
        rgba = remove_outer_white_bg(patch, white_dist_hard=26.0, white_dist_soft=56.0, remove_cast_shadow=True)

        # Erase the static digit (3 or 2) on the top white plate of the locked tunnel
        rgba = erase_digit_in_box(rgba, 20, 108, 60, 166)

        # Trim horizontally & vertically to exact tunnel silhouette
        ys, xs = np.where(rgba[:, :, 3] > 20)
        ty0, ty1 = int(ys.min()), int(ys.max()) + 1
        tx0, tx1 = int(xs.min()), int(xs.max()) + 1
        trimmed = rgba[ty0:ty1, tx0:tx1]
        th, tw, _ = trimmed.shape

        # Save full clean long tunnel
        full_img = Image.fromarray(trimmed, mode="RGBA")
        full_img.save(out_long / f"long-{color}-full.png")
        saved[f"long-{color}-full"] = full_img

        # Slice into 3 clean modular segments (proportional along tunnel height):
        # - tail: top cap + white number plate (~0% .. 24%)
        # - body: smooth ribbed cylindrical tube (~24% .. 76%)
        # - door: locked shutter + keyhole (~76% .. 100%)
        cut1 = int(round(th * 0.25))
        cut2 = int(round(th * 0.76))

        tail_img = Image.fromarray(trimmed[0:cut1, :], mode="RGBA")
        body_img = Image.fromarray(trimmed[cut1:cut2, :], mode="RGBA")
        door_img = Image.fromarray(trimmed[cut2:th, :], mode="RGBA")

        tail_img.save(out_long / f"long-{color}-tail.png")
        body_img.save(out_long / f"long-{color}-body.png")
        door_img.save(out_long / f"long-{color}-door.png")

        saved[f"long-{color}-tail"] = tail_img
        saved[f"long-{color}-body"] = body_img
        saved[f"long-{color}-door"] = door_img

    return saved


def build_contact_sheet(cars: dict, blockers: dict) -> Path:
    """Create a dark-checkerboard QA sheet to visually inspect alpha edges & digit removal."""
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    W, H = 1280, 1680
    sheet = Image.new("RGBA", (W, H), (28, 34, 56, 255))
    draw = ImageDraw.Draw(sheet)

    # Checkerboard tiles
    tile = 20
    for y in range(0, H, tile):
        for x in range(0, W, tile):
            if ((x // tile) + (y // tile)) % 2 == 0:
                draw.rectangle([x, y, x + tile, y + tile], fill=(40, 48, 76, 255))

    # Cars: 6 rows x 4 cols
    cell = 110
    for r, color in enumerate(COLORS):
        for c, view in enumerate(VIEWS):
            sp = cars[f"{color}-{view}"].resize((96, 96), Image.Resampling.LANCZOS)
            sheet.paste(sp, (24 + c * cell, 24 + r * cell), sp)

    # Obstacles row (right side top)
    obs_names = ["wall", "blind-box", "tunnel-down", "tunnel-left", "tunnel-right", "tunnel-up"]
    for i, name in enumerate(obs_names):
        sp = blockers[name].resize((110, 110), Image.Resampling.LANCZOS)
        row = i // 3
        col = i % 3
        sheet.paste(sp, (520 + col * 140, 32 + row * 140), sp)

    # Keys row (right side mid)
    for i, color in enumerate(COLORS):
        sp = blockers[f"key-{color}"].resize((92, 92), Image.Resampling.LANCZOS)
        sheet.paste(sp, (520 + i * 116, 360), sp)

    # Long tunnels (full + 3 modular parts separated by a gap!)
    for i, color in enumerate(COLORS):
        x = 40 + i * 200
        full = blockers[f"long-{color}-full"]
        scale = 260 / full.height
        fw = int(full.width * scale)
        sheet.paste(full.resize((fw, 260), Image.Resampling.LANCZOS), (x, 730), full.resize((fw, 260), Image.Resampling.LANCZOS))

        # Modular parts stacked with small 8px gaps underneath
        y_cur = 1040
        for part in ("tail", "body", "door"):
            p = blockers[f"long-{color}-{part}"]
            ph = max(20, int(p.height * scale))
            pr = p.resize((fw, ph), Image.Resampling.LANCZOS)
            sheet.paste(pr, (x, y_cur), pr)
            y_cur += ph + 14

    out_path = SCRATCH_DIR / "sprite-contact-sheet.png"
    sheet.convert("RGB").save(out_path)
    return out_path


def main() -> None:
    cars = extract_cars()
    blockers = extract_blockers()
    contact = build_contact_sheet(cars, blockers)
    total = len(cars) + len(blockers)
    print(f"Extracted {len(cars)} car sprites + {len(blockers)} obstacle/key/tunnel sprites = {total} files.")
    print(f"Contact sheet saved to: {contact}")


if __name__ == "__main__":
    main()
