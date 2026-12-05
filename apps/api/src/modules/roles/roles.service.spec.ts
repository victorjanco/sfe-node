import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { RolesService } from './roles.service';

describe('RolesService', () => {
  let service: RolesService;
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      role: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      permission: {
        findUnique: vi.fn(),
      },
      rolePermission: {
        create: vi.fn(),
        deleteMany: vi.fn(),
        upsert: vi.fn(),
        delete: vi.fn(),
      },
      $transaction: vi.fn(async (cb) => cb(prismaMock)),
    };

    service = new RolesService(prismaMock);
  });

  describe('create', () => {
    it('lanza ConflictException si el nombre del rol ya existe', async () => {
      prismaMock.role.findUnique.mockResolvedValue({ id: 1, name: 'ADMIN' });

      await expect(
        service.create({ name: 'ADMIN', description: 'Rol duplicado' }),
      ).rejects.toThrow(ConflictException);
    });

    it('crea el rol y asocia permisos si se proporcionan', async () => {
      prismaMock.role.findUnique
        .mockResolvedValueOnce(null) // para validación de nombre existente
        .mockResolvedValueOnce({
          id: 10,
          name: 'CAJERO',
          description: 'Cajero de sucursal',
          rolePermissions: [{ permission: { id: 1, name: 'sales.create' } }],
          userRoles: [],
        }); // para findOne

      prismaMock.role.create.mockResolvedValue({ id: 10, name: 'CAJERO' });

      const result = await service.create({
        name: 'CAJERO',
        description: 'Cajero de sucursal',
        permissionIds: [1, 2],
      });

      expect(prismaMock.role.create).toHaveBeenCalledWith({
        data: { name: 'CAJERO', description: 'Cajero de sucursal' },
      });
      expect(prismaMock.rolePermission.create).toHaveBeenCalledTimes(2);
      expect(result.id).toBe(10);
    });
  });

  describe('findAll', () => {
    it('devuelve todos los roles con permisos y usuarios', async () => {
      const rolesList = [
        { id: 1, name: 'SUPER_ADMIN', rolePermissions: [], userRoles: [] },
        { id: 2, name: 'USER', rolePermissions: [], userRoles: [] },
      ];
      prismaMock.role.findMany.mockResolvedValue(rolesList);

      const result = await service.findAll();

      expect(result).toHaveLength(2);
      expect(prismaMock.role.findMany).toHaveBeenCalledWith({
        include: {
          rolePermissions: { include: { permission: true } },
          userRoles: { include: { user: true } },
        },
        orderBy: { id: 'asc' },
      });
    });
  });

  describe('findOne', () => {
    it('lanza NotFoundException si el rol no existe', async () => {
      prismaMock.role.findUnique.mockResolvedValue(null);

      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });

    it('devuelve el rol cuando existe', async () => {
      const role = { id: 1, name: 'ADMIN', rolePermissions: [], userRoles: [] };
      prismaMock.role.findUnique.mockResolvedValue(role);

      const result = await service.findOne(1);
      expect(result.name).toBe('ADMIN');
    });
  });

  describe('findPermissions', () => {
    it('devuelve la lista plana de permisos del rol', async () => {
      prismaMock.role.findUnique.mockResolvedValue({
        id: 1,
        name: 'ADMIN',
        rolePermissions: [
          { permission: { id: 1, name: 'sales.read' } },
          { permission: { id: 2, name: 'sales.create' } },
        ],
      });

      const permissions = await service.findPermissions(1);

      expect(permissions).toHaveLength(2);
      expect(permissions[0].name).toBe('sales.read');
    });

    it('lanza NotFoundException si el rol no existe al buscar permisos', async () => {
      prismaMock.role.findUnique.mockResolvedValue(null);

      await expect(service.findPermissions(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('actualiza datos y sincroniza permisos del rol', async () => {
      const existingRole = { id: 1, name: 'VENDEDOR' };
      prismaMock.role.findUnique
        .mockResolvedValueOnce(existingRole) // findOne previo
        .mockResolvedValueOnce({
          id: 1,
          name: 'VENDEDOR_SENIOR',
          rolePermissions: [{ permission: { id: 5, name: 'sales.read' } }],
          userRoles: [],
        }); // findOne final

      prismaMock.role.update.mockResolvedValue({ id: 1, name: 'VENDEDOR_SENIOR' });

      const updated = await service.update(1, {
        name: 'VENDEDOR_SENIOR',
        permissionIds: [5],
      });

      expect(prismaMock.role.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { name: 'VENDEDOR_SENIOR' },
      });
      expect(prismaMock.rolePermission.deleteMany).toHaveBeenCalledWith({ where: { roleId: 1 } });
      expect(prismaMock.rolePermission.create).toHaveBeenCalledWith({
        data: { roleId: 1, permissionId: 5 },
      });
      expect(updated.name).toBe('VENDEDOR_SENIOR');
    });
  });

  describe('remove', () => {
    it('elimina el rol correctamente', async () => {
      prismaMock.role.findUnique.mockResolvedValue({ id: 2, name: 'TEMP' });
      prismaMock.role.delete.mockResolvedValue({ id: 2 });

      const result = await service.remove(2);

      expect(prismaMock.role.delete).toHaveBeenCalledWith({ where: { id: 2 } });
      expect(result.id).toBe(2);
    });
  });

  describe('assignPermission y removePermission', () => {
    it('asigna un permiso al rol con upsert', async () => {
      prismaMock.role.findUnique.mockResolvedValue({ id: 1 });
      prismaMock.permission.findUnique.mockResolvedValue({ id: 10, name: 'reports.read' });
      prismaMock.rolePermission.upsert.mockResolvedValue({ roleId: 1, permissionId: 10 });

      const result = await service.assignPermission(1, 10);

      expect(prismaMock.rolePermission.upsert).toHaveBeenCalledWith({
        where: { roleId_permissionId: { roleId: 1, permissionId: 10 } },
        update: {},
        create: { roleId: 1, permissionId: 10 },
      });
      expect(result.roleId).toBe(1);
    });

    it('lanza NotFoundException si el permiso a asignar no existe', async () => {
      prismaMock.role.findUnique.mockResolvedValue({ id: 1 });
      prismaMock.permission.findUnique.mockResolvedValue(null);

      await expect(service.assignPermission(1, 999)).rejects.toThrow(NotFoundException);
    });

    it('remueve el permiso del rol', async () => {
      prismaMock.role.findUnique.mockResolvedValue({ id: 1 });
      prismaMock.rolePermission.delete.mockResolvedValue({ roleId: 1, permissionId: 10 });

      await service.removePermission(1, 10);

      expect(prismaMock.rolePermission.delete).toHaveBeenCalledWith({
        where: { roleId_permissionId: { roleId: 1, permissionId: 10 } },
      });
    });
  });
});
