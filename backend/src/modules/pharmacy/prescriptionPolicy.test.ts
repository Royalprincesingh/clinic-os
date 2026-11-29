import {describe,it,expect} from 'vitest';
import {resolvePrescriptionUpdate} from './prescriptionPolicy.js';
describe('medicine edit prescription policy',()=>{
 it('retains an unrestricted medicine on ordinary edit',()=>expect(resolvePrescriptionUpdate({prescriptionRequired:false,regulatorySchedule:'OTC'},false,false)).toEqual({prescriptionRequired:false,regulatorySchedule:'OTC'}));
 it('updates restriction and schedule together',()=>expect(resolvePrescriptionUpdate({prescriptionRequired:false,regulatorySchedule:'OTC'},true,false)).toEqual({prescriptionRequired:true,regulatorySchedule:'Schedule_H'}));
 it('rejects silent removal of prescription restriction',()=>expect(()=>resolvePrescriptionUpdate({prescriptionRequired:true,regulatorySchedule:'Schedule_H'},false,false)).toThrow('Verify'));
 it('allows verified correction of mistaken basic classification',()=>expect(resolvePrescriptionUpdate({prescriptionRequired:true,regulatorySchedule:'Schedule_H'},false,true)).toEqual({prescriptionRequired:false,regulatorySchedule:'OTC'}));
 it('does not permit downgrade of stricter schedules',()=>expect(()=>resolvePrescriptionUpdate({prescriptionRequired:true,regulatorySchedule:'Schedule_H1'},false,true)).toThrow('controlled schedule'));
});
