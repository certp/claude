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
                message: 'Do not use the delete operator. Omit properties when constructing objects or use Reflect.deleteProperty for intentional in-place removal.',
              });
            }
          },
        };
      },
    },
  },
};
