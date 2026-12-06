import pandas as pd
import requests
import matplotlib.pyplot as plt

city_name = input('Введите название города (с большой буквы): ')
start_date = input('Введите начальную дату в формате YYYY-MM-DD: ')
end_date = input('Введите конечную дату в формате YYYY-MM-DD: ')

url = 'https://help.huwise.com/apis/ods-explore-v2/'
