// Synthetic schemas only. The installed generator supplies every DTO and API type.
export function enumExtensionCases() {
  return [
    ['oas3-plain', '3.0.3', 'plain', false],
    ['oas3-names', '3.0.3', 'names', true],
    ['oas3-varnames', '3.0.3', 'varnames', true],
    ['oas3-both', '3.0.3', 'both', true],
    ['oas3-renamed', '3.0.3', 'renamed', true],
    ['oas31-names', '3.1.0', 'names', true],
    ['swagger2-names', '2.0', 'names', true],
    ['swagger2-varnames', '2.0', 'varnames', true]
  ].map(([id, version, extension, nullable]) => ({ id, version, extension, nullable }));
}

export function enumExtensionSpec(item) {
  const decorate = (values, names, varnames) => ({
    type: typeof values[0] === 'number' ? 'integer' : 'string',
    enum: values,
    ...(['names', 'both', 'renamed'].includes(item.extension) ? { 'x-enumNames': names } : {}),
    ...(['varnames', 'both'].includes(item.extension) ? { 'x-enum-varnames': varnames } : {})
  });
  const renamed = item.extension === 'renamed';
  const note = { type: 'string' };
  if (item.nullable) {
    if (item.version === '2.0') note['x-nullable'] = true;
    else if (item.version === '3.1.0') note.type = ['string', 'null'];
    else note.nullable = true;
  }
  const payload = {
    type: 'object',
    required: ['state', 'mode', 'note'],
    properties: {
      state: decorate(['off', 'on'], renamed ? ['TurnedOff', 'TurnedOn'] : ['Disabled', 'Enabled'], [
        'Dormant',
        'Live'
      ]),
      mode: decorate([0, 1], renamed ? ['Halted', 'Started'] : ['Stopped', 'Running'], ['Idle', 'Busy']),
      note
    }
  };
  const ref = { $ref: item.version === '2.0' ? '#/definitions/Payload' : '#/components/schemas/Payload' };
  const post = { operationId: 'echoEnum', security: [], responses: { 200: { description: 'ok' } } };
  const common = { info: { title: 'Synthetic enum extensions', version: '1' }, paths: { '/enum': { post } } };
  if (item.version === '2.0') {
    post.parameters = [{ in: 'body', name: 'payload', required: true, schema: ref }];
    post.responses[200].schema = ref;
    return {
      ...common,
      swagger: '2.0',
      consumes: ['application/json'],
      produces: ['application/json'],
      definitions: { Payload: payload }
    };
  }
  post.requestBody = { required: true, content: { 'application/json': { schema: ref } } };
  post.responses[200].content = { 'application/json': { schema: ref } };
  return { ...common, openapi: item.version, components: { schemas: { Payload: payload } } };
}

export function enumExtensionUsage(item) {
  return `import type {NdsAPI} from 'quasar-app-extension-nds-request-api';
import {createGeneratedApi} from './src/api/factory';
import type {Payload} from './src/api/enums/enums';
type Equal<A,B>=(<T>()=>T extends A?1:2) extends (<T>()=>T extends B?1:2)?true:false;
function exact<T extends true>(){}
async function check(instance:NdsAPI){
 const api=createGeneratedApi(instance).enums.default;
 const body=await api.echoEnum({state:'on',mode:1,note:${item.nullable ? 'null' : "'text'"}});
 exact<Equal<typeof body,Payload>>();
 exact<Equal<typeof body.state,'off'|'on'>>();
 exact<Equal<typeof body.mode,0|1>>();
 exact<Equal<typeof body.note,${item.nullable ? 'string|null' : 'string'}>>();
 const full=await api.echoEnum({state:'off',mode:0,note:'text'},{withResponse:true});
 exact<Equal<typeof full.body,Payload>>();exact<Equal<typeof full.status,200>>();
 // @ts-expect-error unknown enum value
 await api.echoEnum({state:'unknown',mode:0,note:'text'});
 // @ts-expect-error unknown numeric enum value
 await api.echoEnum({state:'on',mode:2,note:'text'});
 // @ts-expect-error note is string or null, never number
 await api.echoEnum({state:'on',mode:1,note:123});
 // @ts-expect-error required note missing
 await api.echoEnum({state:'on',mode:1});
}
void check;
`;
}

export function enumExtensionBrowserEntry(cases) {
  return `import {createNdsAPI} from 'quasar-app-extension-nds-request-api';
${cases
  .map(
    (item, i) => `import {createGeneratedApi as factory${i}} from './${item.id}/src/api/factory';
import {PayloadState as state${i},PayloadMode as mode${i}} from './${item.id}/src/api/enums/enums';`
  )
  .join('\n')}
const cases=[${cases.map((item, i) => `{id:${JSON.stringify(item.id)},nullable:${item.nullable},factory:factory${i},state:state${i},mode:mode${i}}`).join(',')}];
export async function run(){
 const results=[];
 for(const item of cases){
  const instance=await createNdsAPI({origins:[{tag:'backend',baseURL:location.origin+'/api/'+item.id+'/'}]});
  try{
   const api=item.factory(instance).enums.default;
   const body=await api.echoEnum({state:'on',mode:1,note:item.nullable?null:'text'});
   const full=await api.echoEnum({state:'off',mode:0,note:'text'},{withResponse:true});
   if(body.state!=='on'||body.mode!==1||body.note!==(item.nullable?null:'text'))throw new Error('raw '+item.id);
   if(full.status!==200||full.body!==full.data||full.body.state!=='off'||full.body.mode!==0)throw new Error('full '+item.id);
   if(JSON.stringify(Object.values(item.state))!==JSON.stringify(['off','on']))throw new Error('state constants '+item.id);
   if(JSON.stringify(Object.values(item.mode))!==JSON.stringify([0,1]))throw new Error('mode constants '+item.id);
   results.push({id:item.id,body,fullStatus:full.status,state:item.state,mode:item.mode});
  }finally{instance.destroy();if(instance.state!=='destroyed')throw new Error('destroy '+item.id);}
 }
 return results;
}`;
}

export function enumValueCases() {
  return [
    ['renamed-with-host', 'rename', true, 2, 'BREAKING'],
    ['removed-with-host', 'remove', true, 2, 'BREAKING'],
    ['renamed-no-host', 'rename', false, 2, 'BREAKING'],
    ['removed-no-host', 'remove', false, 2, 'BREAKING'],
    ['added-no-host', 'add', false, 1, 'INFO'],
    ['literal-no-host', 'literal', false, 1, 'BREAKING'],
    ['reordered-no-host', 'reorder', false, 0, null],
    ['unused-no-host', 'unused', false, 1, 'BREAKING']
  ].map(([id, change, hostConsumer, valueFindings, severity]) => ({
    id,
    change,
    hostConsumer,
    valueFindings,
    severity
  }));
}

export function enumValueSpecs(item) {
  const before = enumExtensionSpec(enumExtensionCases().find(value => value.id === 'oas3-names'));
  if (item.change === 'unused')
    before.components.schemas.Spare = { type: 'string', enum: ['a', 'b'], 'x-enumNames': ['Alpha', 'Beta'] };
  const after = structuredClone(before),
    fields = after.components.schemas.Payload.properties;
  if (item.change === 'rename') {
    fields.state['x-enumNames'] = ['TurnedOff', 'TurnedOn'];
    fields.mode['x-enumNames'] = ['Halted', 'Started'];
  } else if (item.change === 'remove') {
    for (const field of [fields.state, fields.mode]) {
      field.enum.shift();
      field['x-enumNames'].shift();
    }
  } else if (item.change === 'add') {
    fields.state.enum.push('standby');
    fields.state['x-enumNames'].push('Waiting');
  } else if (item.change === 'literal') fields.state.enum[0] = 'disabled';
  else if (item.change === 'reorder') {
    for (const field of [fields.state, fields.mode]) {
      field.enum.reverse();
      field['x-enumNames'].reverse();
    }
  } else if (item.change === 'unused') delete after.components.schemas.Spare;
  return { before, after };
}

export function enumOldConsumer(item) {
  return `import type {NdsAPI} from 'quasar-app-extension-nds-request-api';
import {createGeneratedApi} from './src/api/factory';
import {PayloadState,PayloadMode${item.change === 'unused' ? ',Spare' : ''}} from './src/api/enums/enums';
export function oldCall(instance:NdsAPI){
 const oldOff:'off'=PayloadState.Disabled;
 ${item.change === 'unused' ? 'const unused=Spare.Alpha;void unused;' : ''}
 return createGeneratedApi(instance).enums.default.echoEnum({state:oldOff,mode:PayloadMode.Stopped,note:null});
}`;
}

export function enumValueBrowserEntry(cases) {
  const phases = cases.flatMap(item =>
    ['before', 'after'].map(phase => ({
      ...item,
      phase,
      directory: phase === 'before' ? 'before/' + item.id : item.id,
      wireId: phase + '-' + item.id
    }))
  );
  return `import {createNdsAPI} from 'quasar-app-extension-nds-request-api';
${phases
  .map(
    (item, i) => `import {createGeneratedApi as factory${i}} from './${item.directory}/src/api/factory';
import {PayloadState as state${i},PayloadMode as mode${i}} from './${item.directory}/src/api/enums/enums';`
  )
  .join('\n')}
export async function run(){const results=[];
${phases
  .map(
    (item, i) => `{
 const instance=await createNdsAPI({origins:[{tag:'backend',baseURL:location.origin+'/api/${item.wireId}/'}]});
 try{
  const api=factory${i}(instance).enums.default;
  const body=await api.echoEnum({state:${item.phase === 'before' ? `state${i}.Disabled` : "'on'"},mode:${item.phase === 'before' ? `mode${i}.Stopped` : '1'},note:null});
  const full=await api.echoEnum({state:'on',mode:1,note:null},{withResponse:true});
  if(body.state!==${item.phase === 'before' ? "'off'" : "'on'"}||body.mode!==${item.phase === 'before' ? '0' : '1'}||body.note!==null)throw new Error('body ${item.wireId}');
  if(full.status!==200||full.body!==full.data||full.body.state!=='on')throw new Error('full ${item.wireId}');
  results.push({id:'${item.wireId}',body,status:full.status});
 }finally{instance.destroy();if(instance.state!=='destroyed')throw new Error('destroy ${item.wireId}');}
}`
  )
  .join('\n')}
return results;}`;
}
