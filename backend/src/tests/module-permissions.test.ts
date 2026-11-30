import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {authorize} from '../middleware/authorize.js';
import {PERMISSIONS,getPermissionsForRole} from '@clinic-os/permissions';
import type {Request,Response} from 'express';

describe('Module authorization regressions',()=>{
 const routes:Record<string,Record<string,string>>={
  patients:{"get('/'":"PATIENTS_READ","get('/stats'":"PATIENTS_READ","get('/export'":"PATIENTS_READ","post('/check-duplicates'":"PATIENTS_WRITE","post('/'":"PATIENTS_WRITE","get('/:id'":"PATIENTS_READ","patch('/:id'":"PATIENTS_WRITE","post('/:id/archive'":"PATIENTS_DELETE"},
  doctors:{"get('/'":"DOCTORS_READ","get('/:id'":"DOCTORS_READ","get('/:id/slots'":"DOCTORS_READ","post('/'":"DOCTORS_WRITE","patch('/:id'":"DOCTORS_WRITE"},
  services:{"get('/'":"SERVICES_READ","post('/'":"SERVICES_MANAGE","patch('/:id'":"SERVICES_MANAGE"},
  branches:{"get('/'":"BRANCHES_MANAGE","post('/'":"BRANCHES_MANAGE","patch('/:id'":"BRANCHES_MANAGE"}
 };
 for(const [module,entries] of Object.entries(routes)){
  for(const [route,permission] of Object.entries(entries)){
   it(module+' '+route+' requires '+permission,()=>{
    const source=readFileSync(new URL('../modules/'+module+'/routes.ts',import.meta.url),'utf8');
    expect(source).toContain('router.'+route+', authorize([PERMISSIONS.'+permission+'])');
   });
  }
 }
 it('rejects read-only actor on a doctor write',()=>{
  let result:unknown;
  const req={actor:{permissions:[PERMISSIONS.DOCTORS_READ]}} as unknown as Request;
  authorize([PERMISSIONS.DOCTORS_WRITE])(req,{} as Response,e=>{result=e;});
  expect(result).toMatchObject({statusCode:403});
 });
 it('allows granted doctor write',()=>{
  let called=false;let result:unknown;
  authorize([PERMISSIONS.DOCTORS_WRITE])({actor:{permissions:[PERMISSIONS.DOCTORS_WRITE]}} as unknown as Request,{} as Response,e=>{called=true;result=e;});
  expect(called).toBe(true);expect(result).toBeUndefined();
 });
 for(const role of ['branch_admin','receptionist','pharmacist','accountant'] as const){
  it(role+' can read billing masters',()=>{
   expect(getPermissionsForRole(role)).toEqual(expect.arrayContaining([PERMISSIONS.PATIENTS_READ,PERMISSIONS.DOCTORS_READ,PERMISSIONS.SERVICES_READ]));
  });
 }
});
