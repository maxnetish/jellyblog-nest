import { currentPostsToCreateRequests } from './current-post-format.mapper';

function currentPost(overrides: Record<string, unknown> = {}) {
  return {
    id: '65bcb9c239',
    owner_id: 'owner-1',
    author: 'admin',
    status: 'published',
    visibility: 'public',
    thumbnail_url: null,
    slug: 'three-old-ladies',
    title: 'Three old ladies',
    annotation: 'Brief text',
    content: 'Body',
    content_type: 'md',
    tags: ['Венеция'],
    attachments: [],
    created_at: '2009-01-10T16:22:00.000Z',
    updated_at: '2018-03-03T14:25:03.684Z',
    ...overrides,
  };
}

const author = 'Alice';

describe('currentPostsToCreateRequests', () => {
  it('maps fields of a single post', () => {
    expect(currentPostsToCreateRequests(currentPost(), author)).toEqual([
      {
        id: '65bcb9c239',
        author,
        thumbnailUrl: null,
        slug: 'three-old-ladies',
        title: 'Three old ladies',
        annotation: 'Brief text',
        content: 'Body',
        contentType: 'md',
        tags: ['Венеция'],
        attachments: [],
        created_at: '2009-01-10T16:22:00.000Z',
        updated_at: '2018-03-03T14:25:03.684Z',
      },
    ]);
  });

  it('maps an array of posts', () => {
    const result = currentPostsToCreateRequests(
      [currentPost(), currentPost({ id: '65bcb9c23a', content_type: 'html' })],
      author,
    );

    expect(result).toHaveLength(2);
    expect(result[1].id).toBe('65bcb9c23a');
    expect(result[1].contentType).toBe('html');
  });

  it('ignores the author from the file', () => {
    const [request] = currentPostsToCreateRequests(currentPost({ author: 'someone else' }), author);

    expect(request.author).toBe(author);
  });

  it('drops owner, status and visibility', () => {
    const [request] = currentPostsToCreateRequests(currentPost(), author);

    expect(request).not.toHaveProperty('owner_id');
    expect(request).not.toHaveProperty('status');
    expect(request).not.toHaveProperty('visibility');
  });

  it('keeps null thumbnail_url and annotation', () => {
    const [request] = currentPostsToCreateRequests(
      currentPost({ thumbnail_url: null, annotation: null }),
      author,
    );

    expect(request.thumbnailUrl).toBeNull();
    expect(request.annotation).toBeNull();
  });

  it('throws on a non-object value', () => {
    expect(() => currentPostsToCreateRequests('nope', author)).toThrow('Unsupported file format');
  });

  it('throws when a required field is missing', () => {
    expect(() => currentPostsToCreateRequests({ title: 'No id' }, author)).toThrow(
      'Unsupported file format',
    );
  });

  it('throws on an invalid slug', () => {
    expect(() => currentPostsToCreateRequests(currentPost({ slug: 'Кириллица' }), author)).toThrow(
      'Unsupported post 65bcb9c239',
    );
  });

  it('throws on a blank content', () => {
    expect(() => currentPostsToCreateRequests(currentPost({ content: '   ' }), author)).toThrow(
      'Unsupported post 65bcb9c239',
    );
  });

  it('throws on an invalid created_at', () => {
    expect(() => currentPostsToCreateRequests(currentPost({ created_at: 'nope' }), author)).toThrow(
      'Unsupported post 65bcb9c239',
    );
  });

  it('throws on an unsupported content type', () => {
    expect(() =>
      currentPostsToCreateRequests(currentPost({ content_type: 'pdf' }), author),
    ).toThrow('Unsupported file format');
  });
});
