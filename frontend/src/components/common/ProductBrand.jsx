import ProductMark from './ProductMark'
import './ProductBrand.css'

// Logo sản phẩm như trang giới thiệu: dấu con tàu màu cam, tên "Cat" màu chữ đậm + "oro" màu cam. Dùng ở đầu sidebar, màn đăng nhập, trang lỗi.
// `collapsed`: sidebar thu gọn, chỉ còn ô. `inverted`: đặt trên nền tối (sidebar tối hiện tại).
export default function ProductBrand({ name = 'Catoro', collapsed = false, inverted = false }) {
  const classNames = ['product-brand']
  if (collapsed) classNames.push('product-brand--collapsed')
  if (inverted) classNames.push('product-brand--inverted')

  return (
    <span className={classNames.join(' ')}>
      <span className="product-brand__mark">
        <ProductMark />
      </span>
      <span className="product-brand__name">
        {name === 'Catoro' ? (
          <>
            Cat<span className="product-brand__accent">oro</span>
          </>
        ) : (
          name
        )}
      </span>
    </span>
  )
}
