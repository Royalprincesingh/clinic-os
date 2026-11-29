import {describe,it,expect} from 'vitest';
import {configSchema} from './billingConfig.js';
const base={pharmacyName:'Clinic Pharmacy',pharmacyLicence:'DL-EXAMPLE',upiId:'clinic@bank',upiPayee:'Clinic',enabledMethods:['cash','upi']};
describe('billing configuration validation',()=>{
 it('accepts valid configuration',()=>expect(configSchema.parse(base).enabledMethods).toEqual(['cash','upi']));
 it('rejects unknown or duplicate payment methods',()=>{expect(configSchema.safeParse({...base,enabledMethods:['cash','cash']}).success).toBe(false);expect(configSchema.safeParse({...base,enabledMethods:['other']}).success).toBe(false);});
 it('rejects empty methods and invalid UPI addresses',()=>{expect(configSchema.safeParse({...base,enabledMethods:[]}).success).toBe(false);expect(configSchema.safeParse({...base,upiId:'https://example.com'}).success).toBe(false);});
 it('rejects unrecognized configuration fields',()=>expect(configSchema.safeParse({...base,tenantId:'other'}).success).toBe(false));
});
