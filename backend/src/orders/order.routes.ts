import { Router } from 'express';
import { validate } from '../lib/validate.js';
import {
  createOrderSchema,
  listOrdersSchema,
  orderIdSchema,
  updateStatusSchema,
} from './order.schemas.js';
import type { OrderService } from './order.service.js';

export function createOrderRouter(orderService: OrderService): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = validate(listOrdersSchema, req.query);
    res.json(await orderService.listOrders(query));
  });

  router.post('/', async (req, res) => {
    const input = validate(createOrderSchema, req.body);
    res.status(201).json({ data: await orderService.createOrder(input) });
  });

  router.patch('/:id', async (req, res) => {
    const { id } = validate(orderIdSchema, req.params);
    const { status } = validate(updateStatusSchema, req.body);
    res.json({ data: await orderService.changeStatus(id, status) });
  });

  return router;
}
