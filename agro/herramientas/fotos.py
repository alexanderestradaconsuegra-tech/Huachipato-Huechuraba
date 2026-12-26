# Recorta y convierte las fotos de banco del sitio (correr desde la raíz del proyecto, donde está la carpeta public/):
#   python3 herramientas/fotos.py <carpeta-con-los-originales>
# La carpeta tiene los JPG originales con el nombre px-<id>.jpg (descargados de Pexels, enlaces en README.md).
# Salida: public/img/*.webp en el tamaño en que la usa la página. Una corrección de color leve e igual para todas
# (negro un poco levantado, saturación contenida) deja las fotos de fuentes distintas con cara de una sola sesión.
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ORIG = Path(sys.argv[1])
OUT = Path.cwd() / 'public' / 'img'
OUT.mkdir(parents=True, exist_ok=True)

# nombre: (id, recorte (x0, y0, x1, y1) en fracción de la foto, ancho final, proporción final, ajuste)
FOTOS = {
    'receber':         (36403186, (0.00, 0.04, 1.00, 0.96), 1000, 0.72, dict(sat=0.92)),
    'pagar':           (8207694,  (0.00, 0.00, 1.00, 0.78), 1000, 0.72, dict(sat=0.9, warm=0.02, q=70, liso=0.7)),
    'prever':          (30122023, (0.27, 0.00, 0.75, 1.00), 1000, 0.72, dict(sat=0.9, q=74)),
    'banco':           (732547,   (0.00, 0.10, 1.00, 0.92), 2400, 2.05, dict(sat=0.9, q=72, liso=0.5)),
    'banco-celular':   (732547,   (0.36, 0.06, 0.92, 1.00), 1080, 0.80, dict(sat=0.9, q=72, liso=0.5)),
    'fecho':           (15256032, (0.00, 0.00, 1.00, 1.00), 2400, 1.40, dict(sat=0.95)),
    'fecho-celular':   (15256032, (0.24, 0.00, 0.62, 1.00), 1080, 0.50, dict(sat=0.95)),
    'cultivo-hortalizas': (3040700, (0.00, 0.20, 1.00, 1.00), 760, 0.75, dict(sat=0.95)),
    'cultivo-frutales':   (574919,  (0.44, 0.00, 0.94, 1.00), 760, 0.75, dict(sat=0.88)),
    'cultivo-cereales':   (265216,  (0.00, 0.00, 0.50, 1.00), 760, 0.75, dict(sat=0.95)),
    'cultivo-vinas':      (442116,  (0.26, 0.00, 0.76, 1.00), 760, 0.75, dict(sat=0.95)),
    'cultivo-viveros':    (1105019, (0.30, 0.00, 0.80, 1.00), 760, 0.75, dict(sat=0.95)),
}


def ajusta(arr, sat=1.0, warm=0.0, lift=0.018):
    # negro levantado de leve y saturación contenida: el mismo "papel" en todas
    arr = lift + arr * (1 - lift * 1.4)
    lum = (0.2126 * arr[..., 0] + 0.7152 * arr[..., 1] + 0.0722 * arr[..., 2])[..., None]
    arr = lum + (arr - lum) * sat
    if warm:
        arr[..., 0] += warm * 0.6
        arr[..., 2] -= warm * 0.6
    return np.clip(arr, 0, 1)


for nome, (pid, (x0, y0, x1, y1), largura, prop, aj) in FOTOS.items():
    aj = dict(aj); q = aj.pop('q', 80); liso = aj.pop('liso', 0)
    im = Image.open(ORIG / f'px-{pid}.jpg').convert('RGB')
    W, H = im.size
    caixa = [x0 * W, y0 * H, x1 * W, y1 * H]
    # ajusta la caja a la proporción final por el centro, sin salir de la foto
    cw, ch = caixa[2] - caixa[0], caixa[3] - caixa[1]
    cx, cy = (caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2
    if cw / ch > prop:
        cw = ch * prop
    else:
        ch = cw / prop
    cx = min(max(cx, cw / 2), W - cw / 2)
    cy = min(max(cy, ch / 2), H - ch / 2)
    rec = im.crop((round(cx - cw / 2), round(cy - ch / 2), round(cx + cw / 2), round(cy + ch / 2)))
    alt = round(largura / prop)
    rec = rec.resize((largura, alt), Image.LANCZOS)
    rec = rec.filter(ImageFilter.GaussianBlur(liso)) if liso else rec.filter(ImageFilter.UnsharpMask(radius=0.8, percent=35, threshold=2))
    arr = ajusta(np.asarray(rec).astype(np.float32) / 255, **aj)
    destino = OUT / f'{nome}.webp'
    Image.fromarray((arr * 255).round().astype(np.uint8)).save(destino, 'WEBP', quality=q, method=6)
    print(f'{destino.name:24s} {largura}x{alt}  {destino.stat().st_size // 1024} KB  (de {W}x{H})')

# ---- sombra de hojas: la luz que atraviesa la página (capa fija, sin foto debajo) ----
# de la foto de la pared: la densidad de la sombra se vuelve alfa. Las sombras rectas de la ventana (el hilo vertical y la barra de la
# derecha) salen restando el perfil de cada columna medido donde no hay hoja.
im = Image.open(ORIG / 'px-5797992.jpg').convert('L')
W, H = im.size
rec = im.crop((0, round(H * 0.585), round(W * 0.53), round(H * 0.83)))  # la rama de abajo, sin el tallo recto
g = np.asarray(rec.filter(ImageFilter.GaussianBlur(3))).astype(np.float32) / 255
parede = np.percentile(g, 95)
dens = np.clip((parede - g) / parede, 0, 1)
fundo = np.where(dens < 0.22, dens, np.nan)
perfil = np.nan_to_num(np.nanmedian(fundo, axis=0), nan=0.0)
perfil = np.convolve(np.pad(perfil, 6, mode='edge'), np.ones(13) / 13, mode='valid')
dens = np.clip(dens - perfil[None, :] * 1.15, 0, 1)
a = np.clip((dens - 0.05) / (0.30 - 0.05), 0, 1)
a = a * a * (3 - 2 * a)
alfa = Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9))
alfa = alfa.resize((1500, round(1500 * rec.height / rec.width)), Image.LANCZOS)
alfa = alfa.transpose(Image.FLIP_LEFT_RIGHT)  # la rama entra por la derecha de la pantalla
# los cuatro bordes se funden: el recorte no debe leerse como un rectángulo en la página
aw, ah = alfa.size
bx = np.clip(np.minimum(np.arange(aw), aw - 1 - np.arange(aw)) / (aw * 0.16), 0, 1)
by = np.clip(np.minimum(np.arange(ah), ah - 1 - np.arange(ah)) / (ah * 0.18), 0, 1)
borde = (bx * bx * (3 - 2 * bx))[None, :] * (by * by * (3 - 2 * by))[:, None]
alfa = Image.fromarray((np.asarray(alfa) * borde).astype(np.uint8))
cor = Image.new('RGB', alfa.size, (26, 42, 28))
cor.putalpha(alfa)
cor.save(OUT / 'sombra-folhas.webp', 'WEBP', quality=82, alpha_quality=80, method=6)
print('sombra-folhas.webp', alfa.size, (OUT / 'sombra-folhas.webp').stat().st_size // 1024, 'KB')
