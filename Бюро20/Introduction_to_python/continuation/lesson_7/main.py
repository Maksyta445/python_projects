import random


LETTER_SCORES = {
    'А': 1,
    'Б': 3,
    'В': 1,
    'Г': 3,
    'Д': 2,
    'Е': 1,
    'Ё': 3,
    'Ж': 5,
    'З': 5,
    'И': 1,
    'Й': 4,
    'К': 2,
    'Л': 2,
    'М': 2,
    'Н': 1,
    'О': 1,
    'П': 2,
    'Р': 1,
    'С': 1,
    'Т': 1,
    'У': 2,
    'Ф': 10,
    'Х': 5,
    'Ц': 5,
    'Ч': 5,
    'Ш': 8,
    'Щ': 10,
    'Ъ': 10,
    'Ы': 4,
    'Ь': 3,
    'Э': 8,
    'Ю': 8,
    'Я': 3
}


def get_random_letter():
    return random.choice(list(LETTER_SCORES.keys()))


def calculate_score(word):
    total_score = 0
    for letter in word:
        total_score += LETTER_SCORES.get(letter.upper(), 0)
    return total_score


def get_word_with_letter():
    random_letter = get_random_letter()
    print(f"Начальная буква: {random_letter}")

    print("Игрок 1")
    while True:
        word_1 = input(f"Введите слово на букву '{random_letter}': ").upper()
        if word_1 and word_1[0] == random_letter:
            break
        else:
            print(f"Слово должно начинаться на '{random_letter}'. Попробуйте снова.")

    print("Игрок 2")
    while True:
        word_2 = input(f"Введите слово на букву '{random_letter}': ").upper()
        if word_2 and word_2[0] == random_letter:
            break
        else:
            print(f"Слово должно начинаться на '{random_letter}'. Попробуйте снова.")

    score_1 = calculate_score(word_1)
    score_2 = calculate_score(word_2)

    print(f"Игрок 1 ввел слово '{word_1}' и набрал {score_1} очков.")
    print(f"Игрок 2 ввел слово '{word_2}' и набрал {score_2} очков.")

    if score_1 > score_2:
        print("Игрок 1 победил!")
    elif score_2 > score_1:
        print("Игрок 2 победил!")
    else:
        print("Ничья!")


def main():
    get_word_with_letter()


if __name__ == "__main__":
    main()
