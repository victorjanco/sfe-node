import { describe, expect, it, beforeEach } from 'vitest';
import { CaslAbilityFactory } from './casl-ability.factory';
import { Action } from './enums/action.enum';

describe('CaslAbilityFactory', () => {
  let factory: CaslAbilityFactory;

  beforeEach(() => {
    factory = new CaslAbilityFactory();
  });

  describe('system.full_access (Super Admin)', () => {
    it('otorga Action.Manage sobre all cuando tiene system.full_access', () => {
      const ability = factory.createForUser({
        id: 1,
        username: 'admin',
        roles: ['SUPER_ADMIN'],
        permissions: ['system.full_access'],
      });

      expect(ability.can(Action.Manage, 'all')).toBe(true);
      expect(ability.can(Action.Create, 'Sale')).toBe(true);
      expect(ability.can(Action.Delete, 'User')).toBe(true);
      expect(ability.can(Action.Update, 'Role')).toBe(true);
    });
  });

  describe('Permisos granulares', () => {
    it('mapea correctamente permisos de ventas (sales.create, sales.read)', () => {
      const ability = factory.createForUser({
        id: 2,
        username: 'cajero',
        roles: ['USER'],
        permissions: ['sales.create', 'sales.read'],
      });

      expect(ability.can(Action.Create, 'Sale')).toBe(true);
      expect(ability.can(Action.Read, 'Sale')).toBe(true);
      expect(ability.can(Action.Read, 'Catalog')).toBe(true);
      expect(ability.can(Action.Read, 'SignificantEvent')).toBe(true);
      expect(ability.can(Action.Delete, 'Sale')).toBe(false);
      expect(ability.can(Action.Create, 'User')).toBe(false);
    });

    it('mapea permisos de administración de roles y permisos', () => {
      const ability = factory.createForUser({
        id: 3,
        username: 'admin_roles',
        roles: ['ADMIN'],
        permissions: ['roles.create', 'roles.update', 'permissions.read'],
      });

      expect(ability.can(Action.Create, 'Role')).toBe(true);
      expect(ability.can(Action.Update, 'Role')).toBe(true);
      expect(ability.can(Action.Delete, 'Role')).toBe(false);
      expect(ability.can(Action.Read, 'Permission')).toBe(true);
      expect(ability.can(Action.Create, 'Permission')).toBe(false);
    });

    it('expande reports.read a lectura de Sale, Invoice y NoteSale', () => {
      const ability = factory.createForUser({
        id: 4,
        username: 'auditor',
        roles: ['AUDITOR'],
        permissions: ['reports.read'],
      });

      expect(ability.can(Action.Read, 'Report')).toBe(true);
      expect(ability.can(Action.Read, 'Sale')).toBe(true);
      expect(ability.can(Action.Read, 'Invoice')).toBe(true);
      expect(ability.can(Action.Read, 'NoteSale')).toBe(true);
      expect(ability.can(Action.Create, 'Sale')).toBe(false);
    });

    it('mapea submódulos de reportes de inventario (stock, kardex, balance)', () => {
      const ability = factory.createForUser({
        id: 5,
        username: 'almacenero',
        roles: ['ALMACEN'],
        permissions: ['reports.stock', 'reports.kardex'],
      });

      expect(ability.can(Action.Read, 'InventoryStock')).toBe(true);
      expect(ability.can(Action.Read, 'InventoryKardex')).toBe(true);
      expect(ability.can(Action.Read, 'InventoryBalance')).toBe(false);
    });

    it('niega cualquier acción cuando el usuario no tiene permisos asignados', () => {
      const ability = factory.createForUser({
        id: 6,
        username: 'sin_permisos',
        roles: [],
        permissions: [],
      });

      expect(ability.can(Action.Read, 'Sale')).toBe(false);
      expect(ability.can(Action.Create, 'User')).toBe(false);
      expect(ability.can(Action.Manage, 'all')).toBe(false);
    });
  });
});
