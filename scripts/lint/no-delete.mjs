// Oxlint's native no-dynamic-delete only covers computed keys.
export default {
  meta: { name: 'certp' },
  rules: {
    'no-delete-operator': {
      create(context) {
        return {
          UnaryExpression(node) {
            if (node.operator === 'delete') {
              context.report({
                node,
                message: 'Construct the next object or filter its entries instead of deleting properties.',
              });
            }
          },
          MemberExpression(node) {
            if (
              node.object.type === 'Identifier' &&
              node.object.name === 'Reflect' &&
              ((!node.computed && node.property.name === 'deleteProperty') ||
                (node.computed && node.property.value === 'deleteProperty'))
            ) {
              context.report({
                node,
                message: 'Do not use Reflect.deleteProperty. Construct the next object or filter its entries.',
              });
            }
          },
        };
      },
    },
  },
};
