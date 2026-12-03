import { cartToast } from '@/components/ui/toast';
import { insertCartSelection } from '@/lib/cart-insertion';
import { cartStore, type CartDetails, type CartSelection } from '@/lib/cart-store';

export function addToCart(selection: CartSelection, details: CartDetails | undefined,
  successMessage: string, openNewLine = true) {
  const added = insertCartSelection(cartStore, selection, details, openNewLine);
  if (added) cartToast.add({ type: 'success', title: successMessage });
  return added;
}
