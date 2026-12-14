import { request } from './http';
import type { NewOrder, Order, OrderPage, OrderQuery, OrderStatus } from './types';

export function listOrders({ status, search, sort, page }: OrderQuery): Promise<OrderPage> {
  const params = new URLSearchParams({ sort, page: String(page) });
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  return request(`/orders?${params}`);
}

export async function createOrder(order: NewOrder): Promise<Order> {
  const { data } = await request<{ data: Order }>('/orders', { method: 'POST', body: order });
  return data;
}

export async function updateOrderStatus(id: number, status: OrderStatus): Promise<Order> {
  const { data } = await request<{ data: Order }>(`/orders/${id}`, {
    method: 'PATCH',
    body: { status },
  });
  return data;
}
