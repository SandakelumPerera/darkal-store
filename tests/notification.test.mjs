import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import './register-react-modules.mjs';

const { Notification } = await import('../components/ui/notification.tsx');
const { Toast, ToastAction, ToastClose, ToastContent, ToastDescription, ToastProvider, ToastTitle, ToastViewport, toast } =
  await import('../components/ui/toast.tsx');

test('notification matches the reference layout with an info icon, title, description and close control', () => {
  const html = renderToStaticMarkup(h(Notification, {
    title: 'Notification topRight', description: 'Hello, Ant Design!', onClose: () => {},
  }));
  assert.match(html, /data-slot="notification" data-type="info"/);
  assert.match(html, /data-slot="notification-icon" aria-hidden="true"/);
  assert.match(html, /fill-blue-500/);
  assert.match(html, /data-slot="notification-title"[^>]*>Notification topRight</);
  assert.match(html, /data-slot="notification-description"[^>]*>Hello, Ant Design!</);
  assert.match(html, /aria-label="Close notification"/);
});

test('notification supports every status and reduces loading animation for reduced-motion users', () => {
  for (const [type, expected] of [
    ['success', 'fill-emerald-500'], ['warning', 'fill-amber-500'],
    ['error', 'fill-red-500'], ['loading', 'motion-reduce:animate-none'], ['custom', 'fill-blue-500'],
  ]) {
    const html = renderToStaticMarkup(h(Notification, { title: 'Status', type }));
    assert.ok(html.includes(expected), `Missing ${type} icon styling`);
  }
});

test('standalone notifications support optional content, actions, custom close labels and RTL', () => {
  const html = renderToStaticMarkup(h(Notification, {
    title: 'تم حفظ المنتج', dir: 'rtl', onClose: () => {}, closeLabel: 'إغلاق الإشعار',
    action: h('button', null, 'View product'),
  }));
  assert.match(html, /dir="rtl"/);
  assert.match(html, /aria-label="إغلاق الإشعار"/);
  assert.match(html, /data-slot="notification-action"/);
  assert.doesNotMatch(html, /data-slot="notification-description"/);
});

function renderToast(position) {
  const item = { id: 'test-notification', type: 'success', title: 'Saved', description: 'Product updated.',
    actionProps: { children: 'Undo' } };
  return renderToStaticMarkup(h(ToastProvider, null,
    h(ToastViewport, { position },
      h(Toast, { toast: item },
        h(ToastContent, null,
          h(Notification, {
            type: item.type, title: h(ToastTitle), description: h(ToastDescription),
            action: h(ToastAction), closeButton: h(ToastClose),
          }),
        ),
      ),
    ),
  ));
}

test('existing toast primitives use notification content and default to top-right', () => {
  const html = renderToast();
  assert.match(html, /data-position="top-right"/);
  assert.match(html, /data-slot="notification"/);
  assert.match(html, /data-slot="toast-title"[^>]*>Saved</);
  assert.match(html, /data-slot="toast-description"[^>]*>Product updated\.</);
  assert.match(html, />Undo</);
  assert.match(html, /aria-label="Close notification"/);
  assert.doesNotMatch(html, /data-behind:opacity-0/);
});

test('all six placements anchor and stack notifications in the correct direction', () => {
  for (const vertical of ['top', 'bottom']) {
    for (const horizontal of ['left', 'center', 'right']) {
      const html = renderToast(`${vertical}-${horizontal}`);
      assert.ok(html.includes(`data-position="${vertical}-${horizontal}"`));
      assert.ok(html.includes(`${vertical}-[max(1rem,env(safe-area-inset-${vertical}))]`));
      assert.ok(html.includes(`[--stack-direction:${vertical === 'top' ? '1' : '-1'}]`));
      assert.ok(html.includes(horizontal === 'center' ? 'left-1/2 -translate-x-1/2' : `${horizontal}-4`));
    }
  }
});

test('the shared toast manager retains add, update, close and promise APIs', () => {
  for (const method of ['add', 'update', 'close', 'promise']) assert.equal(typeof toast[method], 'function');
});
