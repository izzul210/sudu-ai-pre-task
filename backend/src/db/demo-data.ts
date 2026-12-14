import type { OrderStatus } from '../orders/order-status.js';

export interface DemoOrder {
  productName: string;
  quantity: number;
  status: OrderStatus;
  /** Relative to the day of seeding, so the demo always has both overdue and upcoming work. */
  dueInDays: number;
}

export const DEMO_USER = { username: 'manager', password: 'demo1234' };

export const DEMO_ORDERS: DemoOrder[] = [
  { productName: 'Hydraulic valve body, 40 mm', quantity: 1200, status: 'In Progress', dueInDays: 2 },
  { productName: 'Stainless flange DN80', quantity: 450, status: 'Pending', dueInDays: 5 },
  { productName: 'Gearbox housing, cast iron', quantity: 80, status: 'In Progress', dueInDays: -3 },
  { productName: 'Conveyor roller 600 mm', quantity: 2400, status: 'Pending', dueInDays: 9 },
  { productName: 'PCB assembly, motor controller', quantity: 5000, status: 'In Progress', dueInDays: 1 },
  { productName: 'Aluminium heat sink, 120 mm', quantity: 3200, status: 'Pending', dueInDays: 14 },
  { productName: 'Drive shaft, hardened steel', quantity: 150, status: 'Completed', dueInDays: -6 },
  { productName: 'Bearing block UCP205', quantity: 900, status: 'Pending', dueInDays: 21 },
  { productName: 'Pump impeller, bronze', quantity: 60, status: 'Pending', dueInDays: 0 },
  { productName: 'Control cabinet, IP65', quantity: 12, status: 'In Progress', dueInDays: 7 },
  { productName: 'Injection-moulded cap, 28 mm', quantity: 25000, status: 'Pending', dueInDays: 4 },
  { productName: 'Welded frame, pallet lifter', quantity: 18, status: 'Pending', dueInDays: 28 },
  { productName: 'Servo mounting bracket', quantity: 640, status: 'Completed', dueInDays: -1 },
  { productName: 'Rubber gasket set, DN50', quantity: 8000, status: 'Pending', dueInDays: 35 },
  { productName: 'Linear guide rail 1200 mm', quantity: 220, status: 'In Progress', dueInDays: 12 },
  { productName: 'Cooling fan shroud', quantity: 1500, status: 'Pending', dueInDays: 18 },
  { productName: 'Spindle nut M30', quantity: 4200, status: 'Completed', dueInDays: 3 },
  { productName: 'Wiring harness, packing line', quantity: 340, status: 'Pending', dueInDays: -2 },
  { productName: 'Sheet metal guard, press 4', quantity: 25, status: 'In Progress', dueInDays: 16 },
  { productName: 'Pneumatic cylinder, 63 mm bore', quantity: 380, status: 'Pending', dueInDays: 11 },
  { productName: 'Sensor bracket, laser cut', quantity: 2000, status: 'Completed', dueInDays: -9 },
  { productName: 'Timing pulley 5M, 36 teeth', quantity: 760, status: 'Pending', dueInDays: 24 },
  { productName: 'Machined end plate, 250 mm', quantity: 110, status: 'Pending', dueInDays: 42 },
  { productName: 'Filter housing, polypropylene', quantity: 1800, status: 'In Progress', dueInDays: 6 },
];
