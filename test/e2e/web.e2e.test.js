// E2E de la interfaz web (S3-09): inicio de sesión -> página protegida -> cierre de sesión.
// Corre contra la aplicación en ejecución con las bases reales: `npm start` en local
// o E2E_BASE_URL para Render. request.agent() conserva las cookies entre peticiones,
// igual que el navegador, así que el JWT viaja en la cookie httpOnly `access_token`.
const request = require('supertest');
const { baseUrl, DEMO_CREDENTIALS } = require('./helpers');

// Producto que crea `npm run seed` (las suites del Entregable 2 también dependen de él).
const SEED_PRODUCT = 'Stride Runner Demo';
const PANEL = '/admin/products';
const LOGIN_REDIRECT = `/login?next=${encodeURIComponent(PANEL)}`;

function sessionCookie(res) {
  return (res.headers['set-cookie'] || []).find(cookie => cookie.startsWith('access_token='));
}

describe('E2E web - inicio y cierre de sesión', () => {
  it('sin sesión, el panel redirige a /login con la URL pedida', async () => {
    const res = await request(baseUrl).get(PANEL);
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(LOGIN_REDIRECT);
  });

  it('credenciales incorrectas regresan al formulario sin crear sesión', async () => {
    const res = await request(baseUrl)
      .post('/login?lang=es')
      .type('form')
      .send({ email: DEMO_CREDENTIALS.admin.email, password: 'ContraseñaIncorrecta-123!', next: PANEL });
    expect(res.status).toBe(401);
    expect(res.headers['content-type']).toMatch(/html/);
    expect(sessionCookie(res)).toBeUndefined();
  });

  it('recorre login -> panel -> logout -> panel con la misma sesión', async () => {
    const agent = request.agent(baseUrl);

    // 1. POST /login con el admin demo: JWT en cookie httpOnly y redirección a `next`.
    const login = await agent.post('/login').type('form').send({ ...DEMO_CREDENTIALS.admin, next: PANEL });
    expect(login.status).toBe(302);
    expect(login.headers.location).toBe(PANEL);
    const cookie = sessionCookie(login);
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);

    // 2. GET /admin/products con la cookie: 200 en HTML con un producto del seed.
    const panel = await agent.get(`${PANEL}?lang=es`);
    expect(panel.status).toBe(200);
    expect(panel.headers['content-type']).toMatch(/html/);
    expect(panel.text).toContain(SEED_PRODUCT);
    expect(panel.text).not.toMatch(/password_hash|salt_key/);

    // 3. POST /logout borra la cookie y regresa a la tienda.
    const logout = await agent.post('/logout');
    expect(logout.status).toBe(302);
    expect(logout.headers.location).toBe('/');
    expect(sessionCookie(logout)).toMatch(/^access_token=;/);

    // 4. GET /admin/products ya sin sesión: 302 a /login.
    const after = await agent.get(PANEL);
    expect(after.status).toBe(302);
    expect(after.headers.location).toBe(LOGIN_REDIRECT);
  });
});