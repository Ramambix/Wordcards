import { DIFFICULTIES, DIFFICULTY_LABELS, LANGUAGES, PARTS_OF_SPEECH, POS_LABELS } from '../data/seedCards';

export function CardForm({ form, onChange, onSubmit, onCancel, editingId }) {
  const handleChange = (event) => {
    const { name, value } = event.target;
    onChange({ ...form, [name]: value });
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      onSubmit();
    }
  };

  return (
    <form
      className="card-form"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <h2>{editingId ? 'Редактирование' : 'Новая карточка'}</h2>
      <label>
        Слово
        <input
          name="word"
          value={form.word}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="flashcard"
          required
        />
      </label>
      <label>
        Перевод
        <input
          name="translation"
          value={form.translation}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="карточка"
          required
        />
      </label>
      <div className="row">
        <label>
          Язык
          <select name="language" value={form.language} onChange={handleChange}>
            {LANGUAGES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Часть речи
          <select name="partOfSpeech" value={form.partOfSpeech} onChange={handleChange}>
            {PARTS_OF_SPEECH.map((item) => (
              <option key={item} value={item}>
                {POS_LABELS[item]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Сложность
          <select name="difficulty" value={form.difficulty} onChange={handleChange}>
            {DIFFICULTIES.map((item) => (
              <option key={item} value={item}>
                {DIFFICULTY_LABELS[item]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Пример
        <input
          name="example"
          value={form.example}
          onChange={handleChange}
          placeholder="I review ten flashcards every morning."
        />
      </label>
      <div className="actions">
        <button type="submit">{editingId ? 'Сохранить' : 'Добавить карточку'}</button>
        {editingId ? (
          <button type="button" className="secondary" onClick={onCancel}>
            Отмена
          </button>
        ) : null}
      </div>
    </form>
  );
}
