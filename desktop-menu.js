// One contextual menu across the desk. A native popover stays above dialogs
// and is dismissed by the browser when the user clicks somewhere else.
import {icon} from './studio-icons.js?v=65960eda48d0';
let current;

// Each surface supplies actions for the item under the pointer or keyboard focus.
export function bindDesktopMenu(root, resolve) {
  function open(event) {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    if (event.type === 'keydown' && !(event.key === 'ContextMenu' || event.key === 'F10' && event.shiftKey)) return;
    const config = resolve(event.target, event);
    if (!config?.anchor?.isConnected || !config.items?.length) return;
    event.stopPropagation();
    showDesktopMenu({...config, event});
  }
  root.addEventListener('contextmenu', open);
  root.addEventListener('keydown', open);
  return () => {
    root.removeEventListener('contextmenu', open);
    root.removeEventListener('keydown', open);
  };
}

export function showDesktopMenu({event, anchor, items, label}) {
  if (!anchor?.isConnected || !items.length) return;
  event?.preventDefault();
  current?.close(false);
  const menu = document.createElement('div');
  menu.className = 'desktop-action-menu';
  menu.popover = 'auto';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', label || 'Azioni');
  const buttons = [];
  const controller = new AbortController();
  const previous = document.activeElement;
  const returnTo = previous && anchor.contains(previous) ? previous : anchor;
  function close(restore = true) {
    if (current?.node !== menu) return;
    current = null;
    controller.abort();
    observer.disconnect();
    menu.remove();
    if (restore && returnTo.isConnected) returnTo.focus({preventScroll: true});
  }
  const grouped=items.some((item,index)=>index>0&&item.separatorBefore);
  if(label&&grouped){
    const heading=document.createElement('div');
    heading.className='desktop-menu-heading';
    heading.setAttribute('aria-hidden','true');
    heading.textContent=label;menu.append(heading);
  }
  menu.classList.toggle('has-menu-icons',items.some(item=>item.icon));
  for (const [index,{label:name,action,disabled,shortcut,hint,icon:glyph,separatorBefore}] of items.entries()) {
    if(index>0&&separatorBefore){
      const rule=document.createElement('div');
      rule.setAttribute('role','separator');menu.append(rule);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'menuitem');
    if(glyph)b.insertAdjacentHTML('beforeend',icon(glyph));
    const caption=document.createElement('span');
    caption.className='desktop-menu-label';caption.textContent=name;b.append(caption);
    b.disabled = !!disabled;
    if (shortcut || hint) {
      const key = document.createElement(shortcut?'kbd':'small');
      key.textContent = shortcut || hint;
      b.append(key);
      if(shortcut)b.setAttribute('aria-keyshortcuts',shortcut.replace(/^Ctrl\+/,'Control+').replace(/^Spazio$/,'Space'));
    }
    b.addEventListener('click', () => { close(); action(); });
    menu.append(b);
    if (!disabled) buttons.push(b);
  }
  const observer = new MutationObserver(() => {
    if (!anchor.isConnected || !anchor.getClientRects().length) close(false);
  });
  const container = anchor.closest('dialog[open], :fullscreen') || document.body;
  container.append(menu);
  current = {node: menu, close};
  menu.showPopover();
  const pointer = event?.type === 'contextmenu' && (event.clientX || event.clientY);
  let anchorRect = anchor.getBoundingClientRect();
  function position(rect) {
    const bounds = menu.getBoundingClientRect();
    const x = pointer ? event.clientX : rect.left;
    const y = pointer ? event.clientY : rect.bottom + 3;
    menu.style.left = Math.max(6, Math.min(x, innerWidth - bounds.width - 6)) + 'px';
    menu.style.top = Math.max(6, Math.min(y, innerHeight - bounds.height - 6)) + 'px';
  }
  position(anchorRect);
  observer.observe(container, {childList:true, subtree:true});
  menu.addEventListener('toggle', e => { if (e.newState === 'closed') close(false); });
  menu.addEventListener('keydown', e => {
    const i = buttons.indexOf(document.activeElement);
    const next = {ArrowDown:i+1, ArrowUp:i-1, Home:0, End:buttons.length-1}[e.key];
    if (next !== undefined && buttons.length) {
      e.preventDefault(); e.stopPropagation();
      buttons[(next+buttons.length)%buttons.length].focus();
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      e.stopPropagation();
      if (e.key === 'Escape') e.preventDefault();
      close();
    }
  });
  // Canvas regions, inspectors and scrollable racks have different scroll owners.
  document.addEventListener('scroll', e => {
    if (!e.target.contains?.(anchor)) return;
    const rect = anchor.getBoundingClientRect();
    if (Math.abs(rect.top-anchorRect.top)<.5 && Math.abs(rect.left-anchorRect.left)<.5) return;
    const clip = e.target === document ? {top:0,bottom:innerHeight,left:0,right:innerWidth} : e.target.getBoundingClientRect();
    if (pointer || rect.bottom < clip.top || rect.top > clip.bottom || rect.right < clip.left || rect.left > clip.right) close(false);
    else { anchorRect = rect; position(rect); }
  }, {capture:true, passive:true, signal:controller.signal});
  window.addEventListener('resize', () => close(false), {signal:controller.signal});
  buttons[0]?.focus({preventScroll:true});
}
