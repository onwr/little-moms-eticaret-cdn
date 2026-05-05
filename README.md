# Little Moms CDN (PHP)

Bu klasor, uygulamadan ayri calisacak CDN upload servisidir.

## Ozellikler

- Token kontrollu upload endpoint (`POST /upload.php`)
- Gorsel kaydetme: `/products/{id}/{filename}`
- Otomatik boyutlar:
  - `/products/{id}/thumbnail/{filename}`
  - `/products/{id}/medium/{filename}`
- Unique dosya ismi (`random_bytes`)
- Uzun sureli cache header (`Cache-Control: public, max-age=31536000`)

## Kurulum

1. Bu klasorde `.env.example` dosyasini `.env` olarak kopyala.
2. `.env` icine guclu bir `CDN_UPLOAD_TOKEN` yaz.
3. Domaini `CDN_BASE_URL` olarak ayarla.
4. Web server document root'u `cdn/public` olacak sekilde ayarla.
5. PHP GD extension aktif olmali (thumbnail/medium uretimi icin).

## API

### `POST /upload.php`

Header:

- `Authorization: Bearer <CDN_UPLOAD_TOKEN>`  
  veya
- `x-cdn-token: <CDN_UPLOAD_TOKEN>`

Form-Data:

- `productId` (zorunlu, sayi)
- `file` (zorunlu, `jpg|jpeg|png|webp`)

Basarili cevap:

```json
{
  "message": "Upload successful.",
  "productId": 12,
  "filename": "abc123.jpg",
  "paths": {
    "original": "/products/12/abc123.jpg",
    "thumbnail": "/products/12/thumbnail/abc123.jpg",
    "medium": "/products/12/medium/abc123.jpg"
  },
  "urls": {
    "original": "https://cdn.littlemomystore.com/products/12/abc123.jpg",
    "thumbnail": "https://cdn.littlemomystore.com/products/12/thumbnail/abc123.jpg",
    "medium": "https://cdn.littlemomystore.com/products/12/medium/abc123.jpg"
  }
}
```
