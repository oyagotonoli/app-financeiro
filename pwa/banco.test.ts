import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { it, expect } from 'vitest'

it('SQL: bloqueia anônimos, isola usuários e impede atualização com revisão antiga', async () => {
  const db = new PGlite()
  try {
    const a = '00000000-0000-0000-0000-000000000001'
    const b = '00000000-0000-0000-0000-000000000002'
    await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${a}'),('${b}');
    create function auth.uid() returns uuid language sql as $$ select current_setting('teste.uid')::uuid $$;
    grant usage on schema auth to authenticated;
  `)
    await db.exec(readFileSync('supabase/migrations/001_financeiro.sql', 'utf8'))
    await db.exec('set role anon')
    await expect(db.query('select * from financeiro')).rejects.toThrow()
    await db.exec(`set role authenticated; set teste.uid='${a}'`)
    const r = await db.query<{ revisao: string }>(
      "insert into financeiro(dono,conteudo) values ($1,'original') returning revisao",
      [a],
    )
    const inicial = r.rows[0]!.revisao
    await db.exec(`set teste.uid='${b}'`)
    expect((await db.query('select * from financeiro')).rows).toHaveLength(0)
    expect((await db.query("update financeiro set conteudo='erro' returning dono")).rows).toHaveLength(0)
    await expect(db.query("insert into financeiro(dono,conteudo) values ($1,'erro')", [a])).rejects.toThrow()
    await db.exec(`set teste.uid='${a}'`)
    const alterar = () =>
      db.query<{ revisao: string }>(
        "update financeiro set conteudo='novo' where dono=$1 and revisao=$2 returning revisao",
        [a, inicial],
      )
    expect((await alterar()).rows[0]!.revisao).not.toBe(inicial)
    expect((await alterar()).rows).toHaveLength(0)
  } finally {
    await db.close()
  }
}, 30000)
