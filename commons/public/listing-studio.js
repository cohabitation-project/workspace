// Presentation only. Existing market.js owns uploads and saving.
const form = document.getElementById('mk-form');
if (form?.classList.contains('ls-form')) {
  const field = name => form.elements.namedItem(name);
  const value = name => field(name)?.value || '';
  const label = name => field(name)?.selectedOptions?.[0]?.textContent || '';
  const put = (id, text) => { document.getElementById(id).textContent = text; };
  const render = () => {
    put('ls-title', value('title').trim() || 'Your creation');
    put('ls-description', value('text').trim() || 'Your description will appear here.');
    put('ls-category', label('category') || 'Category');
    const mode = value('price_mode');
    const amount = Number(value('price_amount'));
    put('ls-price-preview', mode === 'fixed' ? (amount > 0 ? new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(amount) : 'Set your price') : ({free:'Free',donation:'Optional donation',packages:'Service packages',quote:'Ask for a quote'}[mode] || 'Price'));
    const selected = form.querySelector('input[name=images]:checked');
    const src = selected?.closest('label')?.querySelector('img');
    const image = document.getElementById('ls-image');
    if (src && /^\/images\/[A-Za-z0-9_-]+$/.test(src.getAttribute('src') || '')) {
      image.src = src.getAttribute('src'); image.alt = src.alt || 'Selected product image'; image.hidden = false;
    } else { image.hidden = true; image.removeAttribute('src'); }
    document.getElementById('ls-empty').hidden = !image.hidden;
  };
  form.addEventListener('input', render);
  form.addEventListener('change', render);
  const list = form.querySelector('.mk-imglist');
  if (list) new MutationObserver(render).observe(list,{childList:true,subtree:true});
  render();
}
