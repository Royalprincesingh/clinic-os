import {BadRequestError} from '../../shared/errors.js';
export type RegulatorySchedule='OTC'|'Consumable'|'Schedule_H'|'Schedule_H1'|'Schedule_X'|'Schedule_G'|'Narcotic';
export function resolvePrescriptionUpdate(previous:{prescriptionRequired:boolean;regulatorySchedule:RegulatorySchedule},requested:boolean,verifiedCorrection:boolean):{prescriptionRequired:boolean;regulatorySchedule:RegulatorySchedule}{
 const restricted=!['OTC','Consumable'].includes(previous.regulatorySchedule);
 if(requested)return {prescriptionRequired:true,regulatorySchedule:restricted?previous.regulatorySchedule:'Schedule_H'};
 if(!previous.prescriptionRequired&&!restricted)return {prescriptionRequired:false,regulatorySchedule:previous.regulatorySchedule};
 if(!verifiedCorrection)throw new BadRequestError('Verify the medicine classification before removing the prescription requirement.',{'body.prescriptionRequired':['Confirm a verified catalogue correction.']});
 if(!['OTC','Consumable','Schedule_H'].includes(previous.regulatorySchedule))throw new BadRequestError('This controlled schedule cannot be changed through the billing catalogue.');
 return {prescriptionRequired:false,regulatorySchedule:previous.regulatorySchedule==='Consumable'?'Consumable':'OTC'};
}
