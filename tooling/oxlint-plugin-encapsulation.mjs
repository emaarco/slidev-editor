import { basename, dirname } from 'node:path'

const MUTABLE_COLLECTION_TYPES = ['Array', 'Map', 'Set', 'Record', 'WeakMap', 'WeakSet']
const MODULE_STATE_CONSTRUCTORS = ['Map', 'Set', 'WeakMap', 'WeakSet']
const UTILITY_NAME = /^(utils?|helpers?)$|[-_.](utils?|helpers?)$|[a-z](Utils?|Helpers?)$/

function isHidden(member) {
  return (
    member.accessibility === 'private' ||
    member.accessibility === 'protected' ||
    member.key?.type === 'PrivateIdentifier'
  )
}

function referencedTypeName(typeAnnotation) {
  const type = typeAnnotation?.typeAnnotation
  return type?.type === 'TSTypeReference' && type.typeName.type === 'Identifier' ? type.typeName.name : null
}

function isMutableCollectionType(typeAnnotation) {
  const type = typeAnnotation?.typeAnnotation?.type
  if (type === 'TSArrayType' || type === 'TSTupleType') return true
  return MUTABLE_COLLECTION_TYPES.includes(referencedTypeName(typeAnnotation))
}

function constructs(value, constructors) {
  return (
    value?.type === 'NewExpression' && value.callee.type === 'Identifier' && constructors.includes(value.callee.name)
  )
}

function isMutableCollectionValue(value) {
  return value?.type === 'ArrayExpression' || constructs(value, MUTABLE_COLLECTION_TYPES)
}

const noModuleState = {
  meta: {
    type: 'problem',
    messages: {
      variable: '`{{name}}` is mutable state on module level. Give it to an instance.',
      collection:
        '`{{name}}` is a mutable collection on module level. Type a constant table `ReadonlyMap`/`ReadonlySet`, or give the state to an instance.',
    },
  },
  create(context) {
    // The top level of a `<script setup>` runs once per component instance.
    if (context.filename.endsWith('.vue')) return {}
    function check(declaration) {
      for (const declarator of declaration.declarations) {
        const data = { name: declarator.id.name ?? '(pattern)' }
        const isReadonly = /^Readonly(Map|Set)$/.test(referencedTypeName(declarator.id.typeAnnotation) ?? '')
        if (declaration.kind !== 'const') context.report({ node: declarator, messageId: 'variable', data })
        else if (!isReadonly && constructs(declarator.init, MODULE_STATE_CONSTRUCTORS))
          context.report({ node: declarator, messageId: 'collection', data })
      }
    }
    return {
      'Program > VariableDeclaration': check,
      'Program > ExportNamedDeclaration > VariableDeclaration': check,
    }
  },
}

const noOpenField = {
  meta: {
    type: 'problem',
    messages: {
      field: '`{{name}}` is a public field anyone can overwrite. Make it `readonly` or private.',
      collection: '`{{name}}` hands out a mutable collection. Type it `readonly T[]`, `ReadonlyMap` or `ReadonlySet`.',
    },
  },
  create(context) {
    function check(member, { name, typeAnnotation, value }) {
      if (isHidden(member)) return
      const data = { name: name ?? '(computed)' }
      if (!member.readonly) context.report({ node: member, messageId: 'field', data })
      else if (isMutableCollectionType(typeAnnotation) || (!typeAnnotation && isMutableCollectionValue(value)))
        context.report({ node: member, messageId: 'collection', data })
    }
    return {
      PropertyDefinition(node) {
        check(node, { name: node.key.name, typeAnnotation: node.typeAnnotation, value: node.value })
      },
      TSParameterProperty(node) {
        const { parameter } = node
        const target = parameter.type === 'AssignmentPattern' ? parameter.left : parameter
        check(node, { name: target.name, typeAnnotation: target.typeAnnotation, value: parameter.right })
      },
    }
  },
}

const noUtilityModule = {
  meta: {
    type: 'suggestion',
    messages: {
      utility: '`{{name}}` is a utility module. Move each function to the type it works on.',
    },
  },
  create(context) {
    return {
      Program(node) {
        const stem = basename(context.filename).replace(/(\.(test|spec))?\.\w+$/, '')
        const folder = basename(dirname(context.filename))
        const name = [stem, folder].find((candidate) => UTILITY_NAME.test(candidate))
        if (name) context.report({ node, loc: { line: 1, column: 0 }, messageId: 'utility', data: { name } })
      },
    }
  },
}

const noExportAll = {
  meta: {
    type: 'problem',
    messages: {
      exportAll: '`export *` makes everything of `{{source}}` public and grows with it. Name each export.',
    },
  },
  create(context) {
    return {
      ExportAllDeclaration(node) {
        context.report({ node, messageId: 'exportAll', data: { source: node.source.value } })
      },
    }
  },
}

export default {
  meta: { name: 'encapsulation' },
  rules: {
    'no-module-state': noModuleState,
    'no-open-field': noOpenField,
    'no-utility-module': noUtilityModule,
    'no-export-all': noExportAll,
  },
}
