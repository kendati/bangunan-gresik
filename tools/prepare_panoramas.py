"""Buat versi web dari panorama drone: HD 8192 px, SD 4096 px, dan thumbnail.

Pakai: python tools/prepare_panoramas.py <manifest.json> <folder_repo>
manifest: [{"src": "D:/...JPG", "out": "slug/scene", "thumb_yaw": 0}]
Butuh: opencv-python, numpy
"""
import json, os, sys
from concurrent.futures import ThreadPoolExecutor
import cv2
import numpy as np

cv2.setNumThreads(2)
man, repo = sys.argv[1:3]


def save(im, p, q):
    cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tofile(p)


def view(im, yaw, pitch=-8, fov=95, w=960, h=600):
    f = w / 2 / np.tan(np.radians(fov / 2))
    x, y = np.meshgrid(np.arange(w) - w / 2, np.arange(h) - h / 2)
    p = np.radians(pitch)
    Y, Z = y * np.cos(p) - f * np.sin(p), y * np.sin(p) + f * np.cos(p)
    lon, lat = np.arctan2(x, Z) + np.radians(yaw), np.arctan2(-Y, np.hypot(x, Z))
    H, W = im.shape[:2]
    return cv2.remap(im, ((lon / 2 / np.pi + .5) % 1 * W).astype(np.float32), ((.5 - lat / np.pi) * H).astype(np.float32),
                     cv2.INTER_AREA, borderMode=cv2.BORDER_WRAP)


def job(m):
    o = f"{repo}/assets/panoramas/{m['out']}"
    if os.path.exists(o + '-thumb.webp'):
        return
    os.makedirs(os.path.dirname(o), exist_ok=True)
    im = cv2.imdecode(np.fromfile(m['src'], np.uint8), cv2.IMREAD_COLOR)
    hd = cv2.resize(im, (8192, 4096), interpolation=cv2.INTER_AREA) if im.shape[1] > 8192 else im
    sd = cv2.resize(hd, (4096, 2048), interpolation=cv2.INTER_AREA)
    save(hd, o + '.webp', 72)
    save(sd, o + '-sd.webp', 72)
    save(view(sd, m.get('thumb_yaw', 0), m.get('thumb_pitch', -8)), o + '-thumb.webp', 78)
    print(m['out'], os.path.getsize(o + '.webp') // 1024, os.path.getsize(o + '-sd.webp') // 1024, 'KB', flush=True)


with ThreadPoolExecutor(3) as p:
    list(p.map(job, json.load(open(man, encoding='utf-8'))))
