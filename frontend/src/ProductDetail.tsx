import { type Producto, moneda, estadoProducto } from './api';
import { productImage } from './productImages';
export default function ProductDetail({ producto }: { producto: Producto }) {
  const image = productImage(producto);
  return <section className="panel product-detail"><div className="heading"><h2>{producto.nombre}</h2><span className="badge pending">{estadoProducto(producto)}</span></div>
    {image.src && <><img className="product-image" src={image.src} alt={producto.nombre} referrerPolicy="no-referrer" onError={e => { e.currentTarget.hidden = true; }} /></>}
    <dl><div><dt>Categoría</dt><dd>{producto.categoria}</dd></div><div><dt>Marca</dt><dd>{producto.marca || 'Sin marca'}</dd></div><div><dt>Precio</dt><dd>{moneda(producto.precio)}</dd></div><div><dt>Existencias</dt><dd>{producto.stock}</dd></div><div><dt>Stock mínimo</dt><dd>{producto.stock_minimo ?? 5}</dd></div><div><dt>Descripción</dt><dd>{producto.descripcion || 'Sin descripción'}</dd></div></dl>
    <div className="form-actions"><a className="button button--secondary" href="#/admin/productos">Volver al listado</a><a className="button" href={`#/admin/productos/${producto.id}/editar`}>Editar producto</a></div>
  </section>;
}
