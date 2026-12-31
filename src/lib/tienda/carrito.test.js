import { describe, it, expect } from 'vitest';
import { agregar, cambiarCantidad, quitar, subtotal, cantidadTotal, unidadesEnvio, sueltos, deserializar, conciliar, itemDeProducto } from '@/lib/tienda/carrito';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const prod = (id, extra = {}) => ({ id, slug: 'p-' + id.slice(0, 2), name: 'Producto ' + id.slice(0, 2), price_ars: 1000, images: ['https://x/a.jpg'], is_active: true, ...extra });

describe('carrito', () => {
  it('agrega un producto nuevo', () => {
    const c = agregar([], prod(A), 2);
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ productId: A, quantity: 2, price: 1000, image: 'https://x/a.jpg' });
  });
  it('agregar uno que ya está suma la cantidad, no duplica la línea', () => {
    const c = agregar(agregar([], prod(A), 1), prod(A), 3);
    expect(c).toHaveLength(1);
    expect(c[0].quantity).toBe(4);
  });
  it('respeta el máximo por producto (50)', () => {
    expect(agregar(agregar([], prod(A), 40), prod(A), 40)[0].quantity).toBe(50);
    expect(cambiarCantidad(agregar([], prod(A)), A, 999)[0].quantity).toBe(50);
  });
  it('cantidad 0, negativa o inválida saca el producto', () => {
    const c = agregar(agregar([], prod(A)), prod(B));
    for (const q of [0, -3, 'x', NaN, null]) expect(cambiarCantidad(c, A, q).map((i) => i.productId)).toEqual([B]);
  });
  it('cantidades decimales se redondean hacia abajo', () => {
    expect(cambiarCantidad(agregar([], prod(A)), A, 2.9)[0].quantity).toBe(2);
  });
  it('quitar y los totales', () => {
    const c = agregar(agregar([], prod(A, { price_ars: 1500 }), 2), prod(B, { price_ars: 500 }), 3);
    expect(subtotal(c)).toBe(2 * 1500 + 3 * 500);
    expect(cantidadTotal(c)).toBe(5);
    expect(quitar(c, A)).toHaveLength(1);
  });
  it('sin imagen válida, image queda en null', () => {
    expect(itemDeProducto(prod(A, { images: [] })).image).toBeNull();
    expect(itemDeProducto(prod(A, { images: null })).image).toBeNull();
  });
});

describe('deserializar — el localStorage se lee con desconfianza', () => {
  const ok = { productId: A, slug: 'a', name: 'A', price: 100, image: null, quantity: 2, kit: false, unidades: 1 };
  it('lee un carrito válido', () => expect(deserializar(JSON.stringify([ok]))).toEqual([ok]));
  it('JSON roto, vacío o que no es lista → carrito vacío, sin explotar', () => {
    for (const t of ['', 'no json', '{"a":1}', 'null', '42', undefined]) expect(deserializar(t)).toEqual([]);
  });
  it('descarta ítems con id inválido, precio negativo o cantidad cero', () => {
    const malos = [{ ...ok, productId: 'abc' }, { ...ok, price: -5 }, { ...ok, quantity: 0 }, { ...ok, price: 'gratis' }, null, 'x'];
    expect(deserializar(JSON.stringify([ok, ...malos]))).toEqual([ok]);
  });
  it('acota la cantidad a 50 y las líneas a 20', () => {
    expect(deserializar(JSON.stringify([{ ...ok, quantity: 9999 }]))[0].quantity).toBe(50);
    const muchas = Array.from({ length: 30 }, (_, i) => ({ ...ok, productId: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}` }));
    expect(deserializar(JSON.stringify(muchas))).toHaveLength(20);
  });
});

describe('conciliar — el carrito contra el catálogo actual', () => {
  const carrito = () => agregar(agregar([], prod(A, { price_ars: 1000 }), 2), prod(B, { price_ars: 500 }), 1);
  it('sin cambios: todo igual y sin avisos', () => {
    const r = conciliar(carrito(), [prod(A, { price_ars: 1000 }), prod(B, { price_ars: 500 })]);
    expect(r.cambios).toEqual([]);
    expect(r.items).toHaveLength(2);
  });
  it('cambió un precio: se actualiza y se AVISA con el antes y el ahora', () => {
    const r = conciliar(carrito(), [prod(A, { price_ars: 1200 }), prod(B, { price_ars: 500 })]);
    expect(r.items.find((i) => i.productId === A).price).toBe(1200);
    expect(r.cambios).toEqual([{ tipo: 'precio', name: 'Producto 11', antes: 1000, ahora: 1200 }]);
  });
  it('un producto dado de baja o que ya no existe se saca y se avisa', () => {
    const r = conciliar(carrito(), [prod(A, { is_active: false })]);
    expect(r.items).toEqual([]);
    expect(r.cambios.map((c) => c.tipo)).toEqual(['quitado', 'quitado']);
  });
  it('un producto sin precio válido se saca (no se puede vender)', () => {
    const r = conciliar(carrito(), [prod(A, { price_ars: null }), prod(B)]);
    expect(r.items.map((i) => i.productId)).toEqual([B]);
  });
  it('conserva la cantidad que eligió el cliente', () => {
    const r = conciliar(carrito(), [prod(A, { price_ars: 1200 }), prod(B)]);
    expect(r.items.find((i) => i.productId === A).quantity).toBe(2);
  });
});

describe('kits en el carrito', () => {
  const kit = { id: B, slug: 'kit', name: 'Kit', price_ars: 3000, is_active: true, kit_items: [{ product_id: A, quantity: 3 }] };
  const items = agregar(agregar([], { id: A, slug: 'a', name: 'A', price_ars: 1000 }, 2), kit, 2);

  it('un kit cuenta para el envío lo que trae adentro', () => {
    expect(cantidadTotal(items)).toBe(4);
    expect(unidadesEnvio(items)).toBe(8);
  });
  it('lo suelto se separa de los kits (el descuento no los alcanza)', () => {
    expect(subtotal(sueltos(items))).toBe(2000);
  });
  it('si dejó de ser kit, el carrito se corrige', () => {
    const r = conciliar(items, [{ id: A, slug: 'a', name: 'A', price_ars: 1000, is_active: true }, { ...kit, kit_items: [] }]);
    expect(r.items[1]).toMatchObject({ kit: false, unidades: 1 });
  });
});
