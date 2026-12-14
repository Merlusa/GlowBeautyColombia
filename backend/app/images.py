"""Authenticated raster uploads; public immutable product-image retrieval."""
from io import BytesIO
from uuid import UUID, uuid4
import warnings
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool
from .auth import require_admin
from .database import get_db
from .identity_models import Usuario
from .image_models import ImagenProducto

router = APIRouter(prefix='/api/imagenes/productos', tags=['imágenes'])
MAX_BYTES = 5 * 1024 * 1024
MAX_PIXELS = 10_000_000
Image.MAX_IMAGE_PIXELS = MAX_PIXELS
FORMATS = {'image/jpeg': 'JPEG', 'image/png': 'PNG', 'image/webp': 'WEBP'}


def normalize_image(content: bytes, mime: str) -> bytes:
    try:
        with warnings.catch_warnings():
            warnings.simplefilter('error', Image.DecompressionBombWarning)
            with Image.open(BytesIO(content)) as source:
                if source.format != FORMATS[mime]:
                    raise HTTPException(415, 'El contenido no coincide con el tipo de imagen.')
                if source.width * source.height > MAX_PIXELS:
                    raise HTTPException(413, 'La imagen supera los diez millones de píxeles.')
                if getattr(source, 'n_frames', 1) != 1:
                    raise HTTPException(422, 'Selecciona una imagen fija, no una animación.')
                source.verify()
            with Image.open(BytesIO(content)) as source:
                image = ImageOps.exif_transpose(source)
                image.thumbnail((1600, 1600))
                image = image.convert('RGBA' if 'A' in image.getbands() or 'transparency' in image.info else 'RGB')
                result = BytesIO()
                # Re-encoding excludes embedded scripts and private EXIF/location metadata.
                image.save(result, format='WEBP', quality=88, method=4)
                return result.getvalue()
    except (Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise HTTPException(413, 'La imagen tiene dimensiones excesivas.')
    except (UnidentifiedImageError, OSError, ValueError, SyntaxError):
        raise HTTPException(422, 'El archivo no es una imagen válida o está dañado.')


@router.post('', status_code=201)
async def upload_image(request: Request, user: Usuario = Depends(require_admin), db: Session = Depends(get_db)):
    mime = request.headers.get('content-type', '').split(';', 1)[0].strip().lower()
    if mime not in FORMATS:
        raise HTTPException(415, 'Usa una imagen JPG, PNG o WebP.')
    chunks = bytearray()
    async for chunk in request.stream():
        if len(chunks) + len(chunk) > MAX_BYTES:
            raise HTTPException(413, 'El archivo supera el límite de 5 MB.')
        chunks.extend(chunk)
    if not chunks:
        raise HTTPException(422, 'Selecciona una imagen.')
    content = await run_in_threadpool(normalize_image, bytes(chunks), mime)
    id = str(uuid4())
    db.add(ImagenProducto(id=id, contenido=content, tipo_mime='image/webp', subido_por=user.id))
    db.commit()
    return {'url': f'/api/imagenes/productos/{id}'}


@router.get('/{id}')
def get_image(id: UUID, db: Session = Depends(get_db)):
    image = db.get(ImagenProducto, str(id))
    if image is None:
        raise HTTPException(404, 'La imagen no existe.')
    return Response(content=image.contenido, media_type=image.tipo_mime, headers={
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Disposition': 'inline',
    })
