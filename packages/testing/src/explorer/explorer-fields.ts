import {
  getComponentInputSchema,
  schema as z,
  type ComponentSchema,
} from '@intent-driven-interface/backend/component-schemas';

type JSONSchemaNode = z.core.JSONSchema.JSONSchema;
type EnumValue = string | number | boolean;

/** A form control derived from one top-level input property. */
export type InputField = {
  key: string;
  nullable: boolean;
  required: boolean;
  control:
    | { kind: 'enum'; options: EnumValue[] }
    | { kind: 'number'; integer: boolean }
    | { kind: 'string' }
    /** Nested or composite values are edited in the JSON view. */
    | { kind: 'json' };
};

function enumValues(node: JSONSchemaNode): EnumValue[] | null {
  if (node.type === 'boolean') return [true, false];
  const values = node.const !== undefined ? [node.const] : node.enum;
  if (!values) return null;
  return values.filter((value) => value !== null);
}

function describeControl(variants: JSONSchemaNode[]): InputField['control'] {
  const options = variants.map(enumValues);
  if (options.every((values) => values !== null)) {
    return { kind: 'enum', options: options.flat() };
  }

  const [variant] = variants;
  if (variants.length !== 1 || !variant) return { kind: 'json' };
  if (variant.type === 'integer' || variant.type === 'number') {
    return { kind: 'number', integer: variant.type === 'integer' };
  }
  return variant.type === 'string' ? { kind: 'string' } : { kind: 'json' };
}

function describeField(
  key: string,
  property: JSONSchemaNode | boolean,
  required: boolean
): InputField {
  if (typeof property === 'boolean') {
    return { key, nullable: false, required, control: { kind: 'json' } };
  }

  const variants = property.anyOf ?? property.oneOf ?? [property];
  const isNull = (node: JSONSchemaNode) => node.type === 'null';
  const nullable =
    variants.some(isNull) ||
    (Array.isArray(property.type) && property.type.includes('null'));
  const control = describeControl(
    variants
      .filter((node) => !isNull(node))
      .map((node) =>
        Array.isArray(node.type)
          ? { ...node, type: node.type.find((type) => type !== 'null') }
          : node
      )
  );
  return { key, nullable, required, control };
}

/** Derive top-level form controls, or null when the input is not an object. */
export function describeInputFields(
  component: ComponentSchema
): InputField[] | null {
  let root: JSONSchemaNode;
  try {
    root = z.toJSONSchema(getComponentInputSchema(component), {
      io: 'input',
      unrepresentable: 'any',
    });
  } catch {
    return null;
  }
  if (root.type !== 'object') return null;

  const required = new Set(root.required);
  return Object.entries(root.properties ?? {}).map(([key, property]) =>
    describeField(key, property, required.has(key))
  );
}
