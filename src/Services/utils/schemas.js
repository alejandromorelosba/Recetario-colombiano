const { z } = require('zod');

const optText = (max) => z.string().trim().max(max).nullable().optional();

const register = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Mínimo 3 caracteres')
    .max(45)
    .regex(/^[A-Za-z0-9_.-]+$/, 'Solo letras, números, punto, guion y guion bajo'),
  email: z.string().trim().toLowerCase().email('Correo inválido').max(120),
  password: z.string().min(8, 'Mínimo 8 caracteres').max(72, 'Máximo 72 caracteres'),
});

const login = z.object({
  email: z.string().trim().toLowerCase().email('Correo inválido'),
  password: z.string().min(1, 'La contraseña es obligatoria'),
});

const pageParams = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
};

const pagination = z.object(pageParams);

const recipeListQuery = z.object({
  ...pageParams,
  search: z.string().trim().max(100).optional(),
  category: z.coerce.number().int().positive().optional(),
  region: z.coerce.number().int().positive().optional(),
  sort: z.enum(['recent', 'title', 'rating']).default('recent'),
});

const ingredientItem = z
  .object({
    id_ingredient: z.number().int().positive().optional(),
    ingredient_name: z.string().trim().min(1).max(80).optional(),
    quantity: z.number().positive().max(999999).nullable().optional(),
    unit: optText(30),
    note: optText(255),
  })
  .refine((i) => i.id_ingredient || i.ingredient_name, {
    message: 'Indica id_ingredient o ingredient_name',
  });

const stepItem = z.object({
  step_order: z.number().int().positive().max(255).optional(),
  cooking_description: z.string().trim().min(1, 'La descripción del paso es obligatoria'),
  cooking_time_min: z.number().int().min(0).max(32767).nullable().optional(),
  cooking_img: optText(255),
});

const recipeBase = z.object({
  title: z.string().trim().min(1, 'El título es obligatorio').max(120),
  imagen: optText(255),
  intro: z.string().trim().max(10000).nullable().optional(),
  history: z.string().trim().max(20000).nullable().optional(),
  side_dish: optText(255),
  curiosities: z.string().trim().max(5000).nullable().optional(),
  servings: z.number().int().min(1).max(1000).nullable().optional(),
  id_category: z.number().int().positive(),
  id_region: z.number().int().positive(),
  ingredients: z.array(ingredientItem).max(100).default([]),
  steps: z.array(stepItem).max(100).default([]),
});

const createRecipe = recipeBase;
// En la actualización todo es opcional y sin valores por defecto
const updateRecipe = recipeBase
  .omit({ ingredients: true, steps: true })
  .partial()
  .extend({
    ingredients: z.array(ingredientItem).max(100).optional(),
    steps: z.array(stepItem).max(100).optional(),
  });

const category = z.object({
  category_name: z.string().trim().min(1).max(60),
  category_description: optText(255),
});
const region = z.object({ region_name: z.string().trim().min(1).max(60) });
const ingredient = z.object({ ingredient_name: z.string().trim().min(1).max(80) });

const comment = z.object({
  user_comment: z.string().trim().min(1, 'El comentario no puede estar vacío').max(500),
});
const rating = z.object({ puntos: z.number().int().min(1).max(5) });

const uuid = z.string().uuid('ID de usuario inválido');

const updateProfile = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Mínimo 3 caracteres')
    .max(45)
    .regex(/^[A-Za-z0-9_.-]+$/, 'Solo letras, números, punto, guion y guion bajo'),
});

const changePassword = z.object({
  current_password: z.string().min(1, 'Escribe tu contraseña actual'),
  new_password: z.string().min(8, 'Mínimo 8 caracteres').max(72, 'Máximo 72 caracteres'),
});

const userRole = z.object({ role: z.enum(['user', 'admin']) });

const userListQuery = z.object({
  ...pageParams,
  search: z.string().trim().max(100).optional(),
  role: z.enum(['user', 'admin']).optional(),
});

module.exports = {
  uuid, updateProfile, changePassword, userRole, userListQuery,
  register, login, pagination, recipeListQuery,
  createRecipe, updateRecipe, category, region, ingredient, comment, rating,
};
